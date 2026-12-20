package com.example.crm;

import java.io.IOException;
import java.io.Writer;
import java.util.List;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVPrinter;
import org.springframework.stereotype.Service;

@Service
public class CsvExportService {

    private static final String[] HEADERS = {
            "name", "category", "city", "address", "phone", "email", "website",
            "source_url", "status", "reviewed", "follow_up_date", "notes",
            "latitude", "longitude", "osm_id", "updated_at"
    };

    public void writeLeads(Writer writer, List<Lead> leads) throws IOException {
        CSVFormat format = CSVFormat.DEFAULT.builder()
                .setHeader(HEADERS)
                .build();

        try (CSVPrinter printer = new CSVPrinter(writer, format)) {
            for (Lead lead : leads) {
                printer.printRecord(
                        emptyIfNull(lead.getName()),
                        emptyIfNull(lead.getCategory()),
                        emptyIfNull(lead.getCity()),
                        emptyIfNull(lead.getAddress()),
                        emptyIfNull(lead.getPhone()),
                        emptyIfNull(lead.getEmail()),
                        emptyIfNull(lead.getWebsite()),
                        emptyIfNull(lead.getSourceUrl()),
                        emptyIfNull(lead.getStatus()),
                        lead.isReviewed() ? "Reviewed" : "Pending review",
                        lead.getFollowUpDate() == null ? "" : lead.getFollowUpDate().toString(),
                        emptyIfNull(lead.getNotes()),
                        lead.getLatitude() == null ? "" : lead.getLatitude(),
                        lead.getLongitude() == null ? "" : lead.getLongitude(),
                        emptyIfNull(lead.getOsmId()),
                        lead.getUpdatedAt() == null ? "" : lead.getUpdatedAt().toString()
                );
            }
            printer.flush();
        }
    }

    private static String emptyIfNull(String value) {
        return value == null ? "" : value;
    }
}
