package com.example.crm.dto;

public record BulkSaveResult(
        int inserted,
        int duplicates,
        int skipped
) {
}
