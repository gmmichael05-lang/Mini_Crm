package com.example.crm.dto;

import jakarta.validation.constraints.Pattern;

public record LeadUpdateRequest(
        String name,
        @Pattern(regexp = "Restaurant|Cafe|Hotel", message = "must be Restaurant, Cafe, or Hotel")
        String category,
        String city,
        String address,
        String phone,
        String email,
        String website,
        @Pattern(
                regexp = "New|Contacted|Interested|Not Interested",
                message = "must be New, Contacted, Interested, or Not Interested"
        )
        String status,
        Boolean reviewed,
        String followUpDate,
        Boolean clearFollowUpDate,
        String notes,
        String appendNote
) {
}
