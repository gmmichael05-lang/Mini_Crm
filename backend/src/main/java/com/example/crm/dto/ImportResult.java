package com.example.crm.dto;

public record ImportResult(
        int inserted,
        int updated,
        int skipped
) {
}
