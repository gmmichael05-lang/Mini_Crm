package com.example.crm.dto;

import java.util.List;

public record ImportPreviewRow(
        int rowNumber,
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
        String validationStatus,
        String reason
) {
}
