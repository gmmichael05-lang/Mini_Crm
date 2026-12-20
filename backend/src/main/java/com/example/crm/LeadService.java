package com.example.crm;

import com.example.crm.dto.BulkSaveResult;
import com.example.crm.dto.FilterOptions;
import com.example.crm.dto.ImportPreviewResponse;
import com.example.crm.dto.ImportResult;
import com.example.crm.dto.LeadCreateRequest;
import com.example.crm.dto.LeadResponse;
import com.example.crm.dto.LeadUpdateRequest;
import com.example.crm.dto.NoteEntry;
import com.example.crm.dto.PageResponse;
import com.example.crm.dto.StatsResponse;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.io.Writer;
import java.net.URI;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class LeadService {

    public static final List<String> CATEGORIES = List.of("Restaurant", "Cafe", "Hotel");
    public static final List<String> STATUSES = List.of("New", "Contacted", "Interested", "Not Interested");

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "name", "category", "city", "status", "reviewed", "followUpDate", "updatedAt", "createdAt"
    );
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final TypeReference<List<NoteEntry>> HISTORY_TYPE = new TypeReference<>() {};

    private final LeadRepository repository;
    private final CsvExportService exportService;
    private final CsvImportService importService;
    private final ObjectMapper objectMapper;

    public LeadService(LeadRepository repository,
                       CsvExportService exportService,
                       CsvImportService importService,
                       ObjectMapper objectMapper) {
        this.repository = repository;
        this.exportService = exportService;
        this.importService = importService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public PageResponse<LeadResponse> list(String search, String city, String category, String status,
                                           Boolean reviewed, Boolean followUpDue,
                                           int page, int size, String sortParam) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        Sort sort = parseSort(sortParam);
        Pageable pageable = PageRequest.of(safePage, safeSize, sort);

        Page<LeadResponse> result = repository
                .findAll(LeadSpecs.filter(search, city, category, status, reviewed, followUpDue), pageable)
                .map(lead -> LeadResponse.from(lead, objectMapper));

        return new PageResponse<>(
                result.getContent(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public LeadResponse get(UUID id) {
        Lead lead = repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Lead not found"));
        return LeadResponse.from(lead, objectMapper);
    }

    @Transactional
    public LeadResponse update(UUID id, LeadUpdateRequest req) {
        Lead lead = repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Lead not found"));

        Map<String, String> errors = new LinkedHashMap<>();

        if (req.name() != null) {
            if (!StringUtils.hasText(req.name())) {
                errors.put("name", "must not be blank");
            } else {
                lead.setName(req.name().trim());
            }
        }
        if (req.category() != null) {
            lead.setCategory(req.category().trim());
        }
        if (req.city() != null) {
            if (!StringUtils.hasText(req.city())) {
                errors.put("city", "must not be blank");
            } else {
                lead.setCity(req.city().trim());
            }
        }
        if (req.address() != null) {
            if (!StringUtils.hasText(req.address())) {
                errors.put("address", "must not be blank");
            } else {
                lead.setAddress(req.address().trim());
            }
        }
        if (req.phone() != null) {
            lead.setPhone(emptyToNull(req.phone()));
        }
        if (req.email() != null) {
            String email = req.email().trim();
            if (!email.isEmpty() && !EMAIL_PATTERN.matcher(email).matches()) {
                errors.put("email", "must be a valid email");
            } else {
                lead.setEmail(email.isEmpty() ? null : email);
            }
        }
        if (req.website() != null) {
            String website = req.website().trim();
            if (!website.isEmpty() && !isValidUrl(website)) {
                errors.put("website", "must be a valid http or https URL");
            } else {
                lead.setWebsite(website.isEmpty() ? null : website);
            }
        }
        if (req.status() != null) {
            lead.setStatus(req.status().trim());
        }
        if (req.reviewed() != null) {
            lead.setReviewed(req.reviewed());
        }
        if (Boolean.TRUE.equals(req.clearFollowUpDate())) {
            lead.setFollowUpDate(null);
        } else if (req.followUpDate() != null) {
            String rawDate = req.followUpDate().trim();
            if (rawDate.isEmpty()) {
                lead.setFollowUpDate(null);
            } else {
                try {
                    lead.setFollowUpDate(LocalDate.parse(rawDate));
                } catch (DateTimeParseException ex) {
                    errors.put("followUpDate", "must be an ISO date (YYYY-MM-DD)");
                }
            }
        }
        if (req.notes() != null) {
            lead.setNotes(emptyToNull(req.notes()));
        }
        if (StringUtils.hasText(req.appendNote())) {
            String trimmedNote = req.appendNote().trim();
            List<NoteEntry> history = readNoteHistory(lead);
            history.add(0, new NoteEntry(trimmedNote, OffsetDateTime.now()));
            lead.setNoteHistory(writeNoteHistory(history));
            lead.setNotes(trimmedNote);
        }

        if (!errors.isEmpty()) {
            throw new ValidationException(errors);
        }

        return LeadResponse.from(repository.save(lead), objectMapper);
    }

    @Transactional
    public LeadResponse create(LeadCreateRequest req) {
        Map<String, String> errors = new LinkedHashMap<>();

        if (!isValidUrl(req.sourceUrl())) {
            errors.put("sourceUrl", "must be a valid http or https URL");
        }
        if (StringUtils.hasText(req.email()) && !EMAIL_PATTERN.matcher(req.email().trim()).matches()) {
            errors.put("email", "must be a valid email");
        }
        if (StringUtils.hasText(req.website()) && !isValidUrl(req.website())) {
            errors.put("website", "must be a valid http or https URL");
        }
        LocalDate parsedFollowUp = null;
        if (StringUtils.hasText(req.followUpDate())) {
            try {
                parsedFollowUp = LocalDate.parse(req.followUpDate().trim());
            } catch (DateTimeParseException ex) {
                errors.put("followUpDate", "must be an ISO date (YYYY-MM-DD)");
            }
        }
        if (!errors.isEmpty()) {
            throw new ValidationException(errors);
        }

        Lead lead = buildLeadFromRequest(req, parsedFollowUp);
        return LeadResponse.from(repository.save(lead), objectMapper);
    }

    @Transactional
    public BulkSaveResult saveBulk(List<LeadCreateRequest> requests) {
        if (requests == null || requests.isEmpty()) {
            return new BulkSaveResult(0, 0, 0);
        }

        List<Lead> existing = repository.findAll();
        Set<String> existingOsmIds = new HashSet<>();
        Set<String> existingNameAddr = new HashSet<>();
        for (Lead item : existing) {
            if (StringUtils.hasText(item.getOsmId())) {
                existingOsmIds.add(item.getOsmId().trim());
            }
            existingNameAddr.add(CsvImportService.nameAddressKey(item.getName(), item.getAddress()));
        }

        int inserted = 0;
        int duplicates = 0;
        int skipped = 0;

        for (LeadCreateRequest req : requests) {
            if (req == null
                    || !StringUtils.hasText(req.name())
                    || !StringUtils.hasText(req.category())
                    || !CATEGORIES.contains(req.category().trim())
                    || !StringUtils.hasText(req.city())
                    || !StringUtils.hasText(req.address())
                    || !isValidUrl(req.sourceUrl())) {
                skipped++;
                continue;
            }

            String osmId = emptyToNull(req.osmId());
            String key = CsvImportService.nameAddressKey(req.name(), req.address());
            if ((osmId != null && existingOsmIds.contains(osmId)) || existingNameAddr.contains(key)) {
                duplicates++;
                continue;
            }

            LocalDate followUp = null;
            if (StringUtils.hasText(req.followUpDate())) {
                try {
                    followUp = LocalDate.parse(req.followUpDate().trim());
                } catch (DateTimeParseException ignored) {
                    followUp = null;
                }
            }

            Lead lead = buildLeadFromRequest(req, followUp);
            repository.save(lead);
            if (osmId != null) {
                existingOsmIds.add(osmId);
            }
            existingNameAddr.add(key);
            inserted++;
        }

        return new BulkSaveResult(inserted, duplicates, skipped);
    }

    @Transactional
    public void delete(UUID id) {
        Lead lead = repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Lead not found"));
        repository.delete(lead);
    }

    @Transactional(readOnly = true)
    public void writeCsv(Writer writer, String search, String city, String category, String status,
                         Boolean reviewed, Boolean followUpDue) throws IOException {
        List<Lead> leads = repository.findAll(
                LeadSpecs.filter(search, city, category, status, reviewed, followUpDue),
                Sort.by(Sort.Direction.ASC, "name")
        );
        exportService.writeLeads(writer, leads);
    }

    public ImportPreviewResponse previewCsv(InputStream inputStream) {
        return importService.previewCsv(inputStream);
    }

    public ImportResult importCsv(InputStream inputStream) {
        return importService.importCsv(inputStream);
    }

    @Transactional(readOnly = true)
    public FilterOptions filterOptions() {
        return new FilterOptions(
                repository.findDistinctCities(),
                CATEGORIES,
                STATUSES
        );
    }

    @Transactional(readOnly = true)
    public StatsResponse stats() {
        long total = repository.count();
        long pendingReview = repository.countByReviewedFalse();
        long followUpsDue = repository.countFollowUpsDue(LocalDate.now());

        Map<String, Long> byStatus = new LinkedHashMap<>();
        STATUSES.forEach(s -> byStatus.put(s, 0L));
        for (Object[] row : repository.countByStatus()) {
            byStatus.put(String.valueOf(row[0]), ((Number) row[1]).longValue());
        }

        Map<String, Long> byCategory = new LinkedHashMap<>();
        CATEGORIES.forEach(c -> byCategory.put(c, 0L));
        for (Object[] row : repository.countByCategory()) {
            byCategory.put(String.valueOf(row[0]), ((Number) row[1]).longValue());
        }

        Map<String, Long> byCity = new LinkedHashMap<>();
        for (Object[] row : repository.countByCity()) {
            byCity.put(String.valueOf(row[0]), ((Number) row[1]).longValue());
        }

        return new StatsResponse(total, pendingReview, followUpsDue, byStatus, byCategory, byCity);
    }

    private Lead buildLeadFromRequest(LeadCreateRequest req, LocalDate parsedFollowUp) {
        Lead lead = new Lead();
        lead.setOsmId(emptyToNull(req.osmId()));
        lead.setName(req.name().trim());
        lead.setCategory(req.category().trim());
        lead.setCity(req.city().trim());
        lead.setAddress(req.address().trim());
        lead.setPhone(emptyToNull(req.phone()));
        lead.setEmail(emptyToNull(req.email()));
        lead.setWebsite(emptyToNull(req.website()));
        lead.setSourceUrl(req.sourceUrl().trim());
        lead.setLatitude(req.latitude());
        lead.setLongitude(req.longitude());
        lead.setStatus(StringUtils.hasText(req.status()) ? req.status().trim() : "New");
        lead.setReviewed(Boolean.TRUE.equals(req.reviewed()));
        lead.setFollowUpDate(parsedFollowUp);
        String initialNote = emptyToNull(req.notes());
        lead.setNotes(initialNote);
        if (initialNote != null) {
            lead.setNoteHistory(writeNoteHistory(List.of(new NoteEntry(initialNote, OffsetDateTime.now()))));
        }
        return lead;
    }

    private List<NoteEntry> readNoteHistory(Lead lead) {
        List<NoteEntry> list = new ArrayList<>();
        if (StringUtils.hasText(lead.getNoteHistory())) {
            try {
                List<NoteEntry> parsed = objectMapper.readValue(lead.getNoteHistory(), HISTORY_TYPE);
                if (parsed != null) {
                    list.addAll(parsed);
                }
            } catch (Exception ignored) {
                // ignore malformed legacy value
            }
        } else if (StringUtils.hasText(lead.getNotes())) {
            list.add(new NoteEntry(lead.getNotes().trim(), lead.getUpdatedAt() != null ? lead.getUpdatedAt() : OffsetDateTime.now()));
        }
        return list;
    }

    private String writeNoteHistory(List<NoteEntry> entries) {
        try {
            return objectMapper.writeValueAsString(entries);
        } catch (Exception ex) {
            return "[]";
        }
    }

    private Sort parseSort(String sortParam) {
        if (!StringUtils.hasText(sortParam)) {
            return Sort.by(Sort.Direction.ASC, "name");
        }
        String[] parts = sortParam.split(",");
        String field = parts[0].trim();
        if (!ALLOWED_SORT_FIELDS.contains(field)) {
            field = "name";
        }
        Sort.Direction direction = (parts.length > 1 && "desc".equalsIgnoreCase(parts[1].trim()))
                ? Sort.Direction.DESC
                : Sort.Direction.ASC;
        return Sort.by(direction, field);
    }

    private static String emptyToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private static boolean isValidUrl(String value) {
        if (!StringUtils.hasText(value)) {
            return false;
        }
        try {
            URI uri = URI.create(value.trim());
            String scheme = uri.getScheme();
            return scheme != null
                    && (scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))
                    && StringUtils.hasText(uri.getHost());
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }
}
