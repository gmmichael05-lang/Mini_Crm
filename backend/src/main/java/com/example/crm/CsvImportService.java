package com.example.crm;

import com.example.crm.dto.ImportPreviewResponse;
import com.example.crm.dto.ImportPreviewRow;
import com.example.crm.dto.ImportResult;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class CsvImportService {

    private static final List<String> REQUIRED_HEADERS = List.of(
            "name", "category", "city", "address", "source_url"
    );
    private static final Set<String> VALID_CATEGORIES = Set.of("Restaurant", "Cafe", "Hotel");
    private static final Set<String> VALID_STATUSES = Set.of("New", "Contacted", "Interested", "Not Interested");

    private final LeadRepository repository;

    public CsvImportService(LeadRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public ImportPreviewResponse previewCsv(InputStream inputStream) {
        if (inputStream == null) {
            throw new BadCsvException("CSV file is empty");
        }

        CSVFormat format = CSVFormat.DEFAULT.builder()
                .setHeader()
                .setSkipHeaderRecord(true)
                .setIgnoreEmptyLines(true)
                .setTrim(true)
                .build();

        List<Lead> existingLeads = repository.findAll();
        Set<String> existingOsmIds = new HashSet<>();
        Set<String> existingNameAddr = new HashSet<>();
        for (Lead lead : existingLeads) {
            if (StringUtils.hasText(lead.getOsmId())) {
                existingOsmIds.add(lead.getOsmId().trim());
            }
            existingNameAddr.add(nameAddressKey(lead.getName(), lead.getAddress()));
        }

        Set<String> seenOsmInBatch = new HashSet<>();
        Set<String> seenNameAddrInBatch = new HashSet<>();

        List<ImportPreviewRow> rows = new ArrayList<>();
        int readyCount = 0;
        int duplicateCount = 0;
        int missingCityCount = 0;
        int invalidCount = 0;

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(inputStream, StandardCharsets.UTF_8));
             CSVParser parser = format.parse(reader)) {

            Map<String, Integer> headerMap = parser.getHeaderMap();
            if (headerMap == null || headerMap.isEmpty()) {
                throw new BadCsvException("CSV header row is missing");
            }
            for (String required : REQUIRED_HEADERS) {
                if (!headerMap.containsKey(required)) {
                    throw new BadCsvException("Missing required CSV column: " + required);
                }
            }

            int rowNumber = 1;
            for (CSVRecord record : parser) {
                String osmId = emptyToNull(get(record, "osm_id"));
                String name = get(record, "name");
                String category = normalizeCategory(get(record, "category"));
                String city = get(record, "city");
                String address = get(record, "address");
                String phone = get(record, "phone");
                String email = get(record, "email");
                String website = get(record, "website");
                String sourceUrl = get(record, "source_url");
                Double latitude = parseDouble(get(record, "latitude"));
                Double longitude = parseDouble(get(record, "longitude"));

                String validationStatus;
                String reason = "";

                if (!StringUtils.hasText(city)) {
                    validationStatus = "Missing city";
                    reason = "City is required";
                    missingCityCount++;
                } else if (!StringUtils.hasText(name)
                        || !VALID_CATEGORIES.contains(category)
                        || !StringUtils.hasText(address)
                        || !StringUtils.hasText(sourceUrl)) {
                    validationStatus = "Invalid";
                    reason = "Missing required fields or invalid category";
                    invalidCount++;
                } else {
                    String key = nameAddressKey(name, address);
                    boolean isDupOsm = osmId != null && (existingOsmIds.contains(osmId) || seenOsmInBatch.contains(osmId));
                    boolean isDupNameAddr = existingNameAddr.contains(key) || seenNameAddrInBatch.contains(key);
                    if (isDupOsm || isDupNameAddr) {
                        validationStatus = "Duplicate";
                        reason = isDupOsm ? "Matches existing OSM ID" : "Matches existing name & address";
                        duplicateCount++;
                    } else {
                        validationStatus = "Ready";
                        readyCount++;
                        if (osmId != null) {
                            seenOsmInBatch.add(osmId);
                        }
                        seenNameAddrInBatch.add(key);
                    }
                }

                rows.add(new ImportPreviewRow(
                        rowNumber++,
                        osmId,
                        name,
                        category,
                        city,
                        address,
                        phone,
                        email,
                        website,
                        sourceUrl,
                        latitude,
                        longitude,
                        validationStatus,
                        reason
                ));
            }
        } catch (BadCsvException ex) {
            throw ex;
        } catch (IOException | IllegalArgumentException ex) {
            throw new BadCsvException("Could not parse CSV file. Verify UTF-8 encoding and column formatting.");
        }

        return new ImportPreviewResponse(rows, readyCount, duplicateCount, missingCityCount, invalidCount);
    }

    @Transactional
    public ImportResult importCsv(InputStream inputStream) {
        if (inputStream == null) {
            throw new BadCsvException("CSV file is empty");
        }

        CSVFormat format = CSVFormat.DEFAULT.builder()
                .setHeader()
                .setSkipHeaderRecord(true)
                .setIgnoreEmptyLines(true)
                .setTrim(true)
                .build();

        int inserted = 0;
        int updated = 0;
        int skipped = 0;

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(inputStream, StandardCharsets.UTF_8));
             CSVParser parser = format.parse(reader)) {

            Map<String, Integer> headerMap = parser.getHeaderMap();
            if (headerMap == null || headerMap.isEmpty()) {
                throw new BadCsvException("CSV header row is missing");
            }
            for (String required : REQUIRED_HEADERS) {
                if (!headerMap.containsKey(required)) {
                    throw new BadCsvException("Missing required CSV column: " + required);
                }
            }

            for (CSVRecord record : parser) {
                String name = get(record, "name");
                String category = normalizeCategory(get(record, "category"));
                String city = get(record, "city");
                String address = get(record, "address");
                String sourceUrl = get(record, "source_url");

                if (!StringUtils.hasText(name)
                        || !StringUtils.hasText(category)
                        || !VALID_CATEGORIES.contains(category)
                        || !StringUtils.hasText(city)
                        || !StringUtils.hasText(address)
                        || !StringUtils.hasText(sourceUrl)) {
                    skipped++;
                    continue;
                }

                String osmId = emptyToNull(get(record, "osm_id"));
                String phone = emptyToNull(get(record, "phone"));
                String email = emptyToNull(get(record, "email"));
                String website = emptyToNull(get(record, "website"));
                Double latitude = parseDouble(get(record, "latitude"));
                Double longitude = parseDouble(get(record, "longitude"));

                Optional<Lead> existingOpt = osmId != null ? repository.findByOsmId(osmId) : Optional.empty();
                if (existingOpt.isPresent()) {
                    Lead existing = existingOpt.get();
                    existing.setName(name);
                    existing.setCategory(category);
                    existing.setCity(city);
                    existing.setAddress(address);
                    existing.setPhone(phone);
                    existing.setEmail(email);
                    existing.setWebsite(website);
                    existing.setLatitude(latitude);
                    existing.setLongitude(longitude);
                    // Preserve existing status, reviewed, follow-up date, and notes on upsert!
                    repository.save(existing);
                    updated++;
                } else {
                    Lead lead = new Lead();
                    lead.setOsmId(osmId);
                    lead.setName(name);
                    lead.setCategory(category);
                    lead.setCity(city);
                    lead.setAddress(address);
                    lead.setPhone(phone);
                    lead.setEmail(email);
                    lead.setWebsite(website);
                    lead.setSourceUrl(sourceUrl);
                    lead.setLatitude(latitude);
                    lead.setLongitude(longitude);
                    String status = get(record, "status");
                    lead.setStatus(VALID_STATUSES.contains(status) ? status : "New");
                    lead.setNotes(emptyToNull(get(record, "notes")));
                    repository.save(lead);
                    inserted++;
                }
            }
        } catch (BadCsvException ex) {
            throw ex;
        } catch (IOException | IllegalArgumentException ex) {
            throw new BadCsvException("Could not parse CSV file. Verify UTF-8 encoding and column formatting.");
        }

        return new ImportResult(inserted, updated, skipped);
    }

    public static String nameAddressKey(String name, String address) {
        return normalizeToken(name) + "::" + normalizeToken(address);
    }

    private static String normalizeToken(String input) {
        if (input == null) {
            return "";
        }
        return input.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim();
    }

    private static String normalizeCategory(String raw) {
        if (!StringUtils.hasText(raw)) {
            return "";
        }
        String clean = raw.trim();
        if (clean.equalsIgnoreCase("Café") || clean.equalsIgnoreCase("Cafe")) {
            return "Cafe";
        }
        if (clean.equalsIgnoreCase("Restaurant")) {
            return "Restaurant";
        }
        if (clean.equalsIgnoreCase("Hotel")) {
            return "Hotel";
        }
        return clean;
    }

    private static String get(CSVRecord record, String column) {
        if (!record.isMapped(column)) {
            return "";
        }
        String value = record.get(column);
        return value == null ? "" : value.trim();
    }

    private static String emptyToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private static Double parseDouble(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            return Double.parseDouble(value.trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
