package com.example.crm;

import java.util.Map;

public class ValidationException extends RuntimeException {
    private final Map<String, String> fields;

    public ValidationException(Map<String, String> fields) {
        super("Validation failed");
        this.fields = fields;
    }

    public Map<String, String> getFields() {
        return fields;
    }
}
