package com.example.crm;

public class BadCsvException extends RuntimeException {
    public BadCsvException(String message) {
        super(message);
    }
}
