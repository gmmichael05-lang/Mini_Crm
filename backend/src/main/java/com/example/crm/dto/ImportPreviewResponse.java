package com.example.crm.dto;

import java.util.List;

public record ImportPreviewResponse(
        List<ImportPreviewRow> rows,
        int readyCount,
        int duplicateCount,
        int missingCityCount,
        int invalidCount
) {
}
