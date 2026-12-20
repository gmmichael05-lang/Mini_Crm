package com.example.crm.dto;

import java.time.OffsetDateTime;

public record NoteEntry(
        String text,
        OffsetDateTime createdAt
) {
}
