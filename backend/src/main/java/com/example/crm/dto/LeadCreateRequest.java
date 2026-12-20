package com.example.crm.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record LeadCreateRequest(
        String osmId,
        @NotBlank(message = "is required")
        String name,
        @NotBlank(message = "is required")
        @Pattern(regexp = "Restaurant|Cafe|Hotel", message = "must be Restaurant, Cafe, or Hotel")
        String category,
        @NotBlank(message = "is required")
        String city,
        @NotBlank(message = "is required")
        String address,
        String phone,
        String email,
        String website,
        @NotBlank(message = "is required")
        String sourceUrl,
        Double latitude,
        Double longitude,
        @Pattern(
                regexp = "New|Contacted|Interested|Not Interested",
                message = "must be New, Contacted, Interested, or Not Interested"
        )
        String status,
        Boolean reviewed,
        String followUpDate,
        String notes
) {
}
