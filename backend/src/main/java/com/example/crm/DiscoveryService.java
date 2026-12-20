package com.example.crm;

import com.example.crm.dto.DiscoveryLead;
import com.example.crm.dto.DiscoveryResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.BufferedReader;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class DiscoveryService {

    private static final Logger log = LoggerFactory.getLogger(DiscoveryService.class);
    private static final List<String> OVERPASS_ENDPOINTS = List.of(
            "https://overpass-api.de/api/interpreter",
            "https://overpass.kumi.systems/api/interpreter"
    );

    private final LeadRepository repository;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public DiscoveryService(LeadRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    @Transactional(readOnly = true)
    public DiscoveryResponse discover(String rawLocation, String rawCategory, int target, boolean live) {
        String location = StringUtils.hasText(rawLocation) ? rawLocation.trim() : "Cebu City";
        String cityFilter = normalizeLocationName(location);
        String category = normalizeCategoryFilter(rawCategory);
        int safeTarget = Math.min(Math.max(target, 1), 250);

        List<Lead> existing = repository.findAll();
        Set<String> savedOsmIds = new HashSet<>();
        Set<String> savedNameAddr = new HashSet<>();
        for (Lead lead : existing) {
            if (StringUtils.hasText(lead.getOsmId())) {
                savedOsmIds.add(lead.getOsmId().trim());
            }
            savedNameAddr.add(CsvImportService.nameAddressKey(lead.getName(), lead.getAddress()));
        }

        List<RawCandidate> candidates = new ArrayList<>();
        String sourceMode = "Cached OpenStreetMap dataset";

        Path rawCacheFile = resolveRawFile(cityFilter);
        if (rawCacheFile != null && Files.exists(rawCacheFile)) {
            candidates = parseOverpassJsonFile(rawCacheFile, cityFilter);
            sourceMode = "Cached Overpass JSON (" + rawCacheFile.getFileName() + ")";
        } else if (live) {
            List<RawCandidate> fetched = fetchLiveOverpass(cityFilter);
            if (!fetched.isEmpty()) {
                candidates = fetched;
                sourceMode = "Live Overpass API (OpenStreetMap)";
            }
        }

        if (candidates.isEmpty()) {
            Path csvPath = resolveLeadsCsv();
            if (csvPath != null && Files.exists(csvPath)) {
                candidates = parseLeadsCsv(csvPath, cityFilter);
                sourceMode = "Bundled dataset (data/leads.csv)";
            }
        }

        // Prioritize real street addresses first, matching collect_leads.py
        candidates.sort(Comparator.comparing(c -> !c.hasRealAddress));

        Map<String, DiscoveryLead> unique = new LinkedHashMap<>();
        Set<String> seenNameAddr = new HashSet<>();
        int alreadySavedCount = 0;

        for (RawCandidate c : candidates) {
            if (!"All".equals(category) && !category.equalsIgnoreCase(c.category)) {
                continue;
            }
            if (StringUtils.hasText(cityFilter)
                    && !c.city.toLowerCase(Locale.ROOT).contains(cityFilter.toLowerCase(Locale.ROOT))
                    && !cityFilter.toLowerCase(Locale.ROOT).contains(c.city.toLowerCase(Locale.ROOT))) {
                continue;
            }
            String key = CsvImportService.nameAddressKey(c.name, c.address);
            if (unique.containsKey(c.osmId) || seenNameAddr.contains(key)) {
                continue;
            }
            boolean isSaved = savedOsmIds.contains(c.osmId) || savedNameAddr.contains(key);
            if (isSaved) {
                alreadySavedCount++;
            }
            seenNameAddr.add(key);
            unique.put(c.osmId, new DiscoveryLead(
                    c.osmId,
                    c.name,
                    c.category,
                    c.city,
                    c.address,
                    c.phone,
                    c.email,
                    c.website,
                    c.sourceUrl,
                    c.latitude,
                    c.longitude,
                    isSaved
            ));
            if (unique.size() >= safeTarget) {
                break;
            }
        }

        List<DiscoveryLead> results = new ArrayList<>(unique.values());
        int newCount = results.size() - alreadySavedCount;

        return new DiscoveryResponse(
                cityFilter,
                category,
                safeTarget,
                results.size(),
                newCount,
                alreadySavedCount,
                sourceMode,
                results
        );
    }

    private List<RawCandidate> parseOverpassJsonFile(Path file, String defaultCity) {
        try {
            JsonNode root = objectMapper.readTree(file.toFile());
            return extractCandidates(root, defaultCity);
        } catch (IOException ex) {
            log.warn("Could not read cached Overpass file {}", file.getFileName());
            return List.of();
        }
    }

    private List<RawCandidate> fetchLiveOverpass(String area) {
        String safeArea = area.replace("\"", "");
        String query = """
                [out:json][timeout:60];
                area["name"="%s"]["boundary"="administrative"]->.a;
                (
                  nwr["amenity"="restaurant"]["name"](area.a);
                  nwr["amenity"="cafe"]["name"](area.a);
                  nwr["tourism"="hotel"]["name"](area.a);
                );
                out center tags;
                """.formatted(safeArea);

        String body = "data=" + URLEncoder.encode(query, StandardCharsets.UTF_8);
        for (String endpoint : OVERPASS_ENDPOINTS) {
            try {
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(endpoint))
                        .timeout(Duration.ofSeconds(30))
                        .header("Content-Type", "application/x-www-form-urlencoded")
                        .header("User-Agent", "harborlead-mini-crm/1.0")
                        .POST(HttpRequest.BodyPublishers.ofString(body))
                        .build();

                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() >= 200 && response.statusCode() < 300) {
                    JsonNode root = objectMapper.readTree(response.body());
                    List<RawCandidate> parsed = extractCandidates(root, area);
                    if (!parsed.isEmpty()) {
                        return parsed;
                    }
                }
            } catch (Exception ex) {
                log.info("Overpass endpoint {} skipped for {}: {}", endpoint, area, ex.getClass().getSimpleName());
            }
        }
        return List.of();
    }

    private List<RawCandidate> extractCandidates(JsonNode root, String defaultCity) {
        JsonNode elements = root.path("elements");
        if (!elements.isArray()) {
            return List.of();
        }
        List<RawCandidate> out = new ArrayList<>();
        for (JsonNode el : elements) {
            JsonNode tags = el.path("tags");
            String amenity = tags.path("amenity").asText("");
            String tourism = tags.path("tourism").asText("");
            String category = switch (amenity) {
                case "restaurant" -> "Restaurant";
                case "cafe" -> "Cafe";
                default -> "hotel".equals(tourism) ? "Hotel" : "";
            };
            String name = tags.path("name").asText("").trim();
            if (category.isEmpty() || name.isEmpty()) {
                continue;
            }

            Double lat = el.hasNonNull("lat") ? el.get("lat").asDouble() :
                    (el.path("center").hasNonNull("lat") ? el.path("center").get("lat").asDouble() : null);
            Double lon = el.hasNonNull("lon") ? el.get("lon").asDouble() :
                    (el.path("center").hasNonNull("lon") ? el.path("center").get("lon").asDouble() : null);
            if (lat == null || lon == null) {
                continue;
            }

            String house = tags.path("addr:housenumber").asText("").trim();
            String streetName = tags.path("addr:street").asText("").trim();
            String street = (house + " " + streetName).trim();
            String suburb = firstNonBlank(tags.path("addr:suburb").asText(""), tags.path("addr:neighbourhood").asText(""));
            String rawCity = tags.path("addr:city").asText("").trim();
            String city = normalizeCityTag(rawCity, defaultCity);

            List<String> parts = new ArrayList<>();
            if (!street.isEmpty()) parts.add(street);
            if (!suburb.isEmpty()) parts.add(suburb);
            if (!rawCity.isEmpty()) parts.add(rawCity);
            String address = parts.isEmpty()
                    ? String.format(Locale.US, "Coordinates %.5f, %.5f", lat, lon)
                    : String.join(", ", parts);

            String elType = el.path("type").asText("node");
            String elId = el.path("id").asText("");
            String osmId = elType + "/" + elId;
            String sourceUrl = "https://www.openstreetmap.org/" + osmId;

            out.add(new RawCandidate(
                    osmId,
                    name,
                    category,
                    city,
                    address,
                    firstNonBlank(tags.path("phone").asText(""), tags.path("contact:phone").asText("")),
                    firstNonBlank(tags.path("email").asText(""), tags.path("contact:email").asText("")),
                    firstNonBlank(tags.path("website").asText(""), tags.path("contact:website").asText(""), tags.path("url").asText("")),
                    sourceUrl,
                    Math.round(lat * 1_000_000.0) / 1_000_000.0,
                    Math.round(lon * 1_000_000.0) / 1_000_000.0,
                    !street.isEmpty()
            ));
        }
        return out;
    }

    private List<RawCandidate> parseLeadsCsv(Path csvPath, String cityFilter) {
        List<RawCandidate> out = new ArrayList<>();
        CSVFormat format = CSVFormat.DEFAULT.builder()
                .setHeader()
                .setSkipHeaderRecord(true)
                .setIgnoreEmptyLines(true)
                .setTrim(true)
                .build();

        try (BufferedReader reader = Files.newBufferedReader(csvPath, StandardCharsets.UTF_8);
             CSVParser parser = format.parse(reader)) {
            for (CSVRecord r : parser) {
                String city = r.isMapped("city") ? r.get("city") : cityFilter;
                Double lat = parseDoubleOrNull(r.isMapped("latitude") ? r.get("latitude") : "");
                Double lon = parseDoubleOrNull(r.isMapped("longitude") ? r.get("longitude") : "");
                String address = r.isMapped("address") ? r.get("address") : "";
                out.add(new RawCandidate(
                        r.isMapped("osm_id") ? r.get("osm_id") : "",
                        r.isMapped("name") ? r.get("name") : "",
                        r.isMapped("category") ? r.get("category") : "",
                        city,
                        address,
                        r.isMapped("phone") ? r.get("phone") : "",
                        r.isMapped("email") ? r.get("email") : "",
                        r.isMapped("website") ? r.get("website") : "",
                        r.isMapped("source_url") ? r.get("source_url") : "",
                        lat,
                        lon,
                        !address.startsWith("Coordinates ")
                ));
            }
        } catch (IOException ex) {
            log.warn("Could not read bundled CSV dataset");
        }
        return out;
    }

    private static Path resolveRawFile(String city) {
        String slug = city.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "_").replaceAll("^_|_$", "");
        if (slug.isEmpty()) {
            return null;
        }
        for (Path base : List.of(Paths.get("data", "raw"), Paths.get("..", "data", "raw"))) {
            Path candidate = base.resolve(slug + ".json");
            if (Files.exists(candidate)) {
                return candidate;
            }
        }
        return null;
    }

    private static Path resolveLeadsCsv() {
        for (Path candidate : List.of(Paths.get("data", "leads.csv"), Paths.get("..", "data", "leads.csv"))) {
            if (Files.exists(candidate)) {
                return candidate;
            }
        }
        return null;
    }

    private static String normalizeLocationName(String raw) {
        String trimmed = raw.trim();
        int comma = trimmed.indexOf(',');
        return comma > 0 ? trimmed.substring(0, comma).trim() : trimmed;
    }

    private static String normalizeCategoryFilter(String raw) {
        if (!StringUtils.hasText(raw) || "All".equalsIgnoreCase(raw.trim())) {
            return "All";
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
        return "All";
    }

    private static String normalizeCityTag(String rawCity, String area) {
        if (rawCity.isEmpty()) {
            return area;
        }
        if ("Cebu City".equalsIgnoreCase(area)
                && Set.of("cebu", "cebú city", "cebu city", "pardo", "san nicolas central")
                        .contains(rawCity.toLowerCase(Locale.ROOT))) {
            return "Cebu City";
        }
        return rawCity;
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.trim().isEmpty()) {
                return v.trim();
            }
        }
        return "";
    }

    private static Double parseDoubleOrNull(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            return Double.parseDouble(value.trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private record RawCandidate(
            String osmId,
            String name,
            String category,
            String city,
            String address,
            String phone,
            String email,
            String website,
            String sourceUrl,
            Double latitude,
            Double longitude,
            boolean hasRealAddress
    ) {
    }
}
