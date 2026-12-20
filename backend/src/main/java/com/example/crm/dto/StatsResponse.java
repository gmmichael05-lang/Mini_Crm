package com.example.crm.dto;

import java.util.Map;

public record StatsResponse(
        long total,
        long pendingReview,
        long followUpsDue,
        Map<String, Long> byStatus,
        Map<String, Long> byCategory,
        Map<String, Long> byCity
) {
}
