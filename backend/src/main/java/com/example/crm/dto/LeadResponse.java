package com.example.crm.dto;

import com.example.crm.Lead;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

public record LeadResponse(
        UUID id,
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
        String status,
        boolean reviewed,
        LocalDate followUpDate,
        String notes,
        List<NoteEntry> noteHistory,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
    private static final TypeReference<List<NoteEntry>> HISTORY_TYPE = new TypeReference<>() {};

    public static LeadResponse from(Lead lead, ObjectMapper mapper) {
        List<NoteEntry> history = parseHistory(lead.getNoteHistory(), mapper);
        return new LeadResponse(
                lead.getId(),
                lead.getOsmId(),
                lead.getName(),
                lead.getCategory(),
                lead.getCity(),
                lead.getAddress(),
                lead.getPhone() == null ? "" : lead.getPhone(),
                lead.getEmail() == null ? "" : lead.getEmail(),
                lead.getWebsite() == null ? "" : lead.getWebsite(),
                lead.getSourceUrl(),
                lead.getLatitude(),
                lead.getLongitude(),
                lead.getStatus(),
                lead.isReviewed(),
                lead.getFollowUpDate(),
                lead.getNotes(),
                history,
                lead.getCreatedAt(),
                lead.getUpdatedAt()
        );
    }

    private static List<NoteEntry> parseHistory(String raw, ObjectMapper mapper) {
        if (raw == null || raw.isBlank() || mapper == null) {
            return Collections.emptyList();
        }
        try {
            List<NoteEntry> parsed = mapper.readValue(raw, HISTORY_TYPE);
            return parsed == null ? Collections.emptyList() : parsed;
        } catch (Exception ex) {
            return Collections.emptyList();
        }
    }
}
