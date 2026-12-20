package com.example.crm.dto;

public record DiscoveryLead(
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
        boolean alreadySaved
) {
}
