package com.example.crm.dto;

import java.util.List;

public record DiscoveryResponse(
        String location,
        String category,
        int target,
        int totalMatched,
        int newCount,
        int alreadySavedCount,
        String sourceMode,
        List<DiscoveryLead> results
) {
}
