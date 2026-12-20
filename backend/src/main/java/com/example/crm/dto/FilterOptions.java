package com.example.crm.dto;

import java.util.List;

public record FilterOptions(
        List<String> cities,
        List<String> categories,
        List<String> statuses
) {
}
