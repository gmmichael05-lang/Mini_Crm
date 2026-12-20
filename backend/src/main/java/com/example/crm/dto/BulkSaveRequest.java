package com.example.crm.dto;

import java.util.List;

public record BulkSaveRequest(
        List<LeadCreateRequest> leads
) {
}
