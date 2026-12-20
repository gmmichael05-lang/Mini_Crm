package com.example.crm;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LeadControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private LeadRepository repository;

    @Autowired
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        repository.deleteAll();
    }

    private MockMultipartFile sampleCsv() {
        String csv = String.join("\n",
                "osm_id,name,category,city,address,phone,email,website,source_url,latitude,longitude",
                "node/101,Abaca Cafe,Cafe,Cebu City,\"IT Park, Lahug, Cebu City\",+63 32 111 2222,hello@abaca.ph,https://abaca.ph,https://www.openstreetmap.org/node/101,10.3301,123.9062",
                "node/102,Lantaw Restaurant,Restaurant,Cebu City,\"Busay, Cebu City\",,,,https://www.openstreetmap.org/node/102,10.3712,123.8685",
                "way/203,Waterfront Hotel,Hotel,Mandaue City,\"Salinas Dr, Mandaue City\",+63 32 232 6888,,https://waterfronthotels.com.ph,https://www.openstreetmap.org/way/203,10.3268,123.9052"
        );
        return new MockMultipartFile("file", "leads.csv", "text/csv", csv.getBytes(StandardCharsets.UTF_8));
    }

    @Test
    void importPreviewListPatchUpsertExportFlow() throws Exception {
        // 1. Preview CSV before importing
        mockMvc.perform(multipart("/api/leads/import/preview").file(sampleCsv()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.readyCount", is(3)))
                .andExpect(jsonPath("$.duplicateCount", is(0)))
                .andExpect(jsonPath("$.missingCityCount", is(0)));

        // 2. Import CSV
        mockMvc.perform(multipart("/api/leads/import").file(sampleCsv()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.inserted", is(3)))
                .andExpect(jsonPath("$.updated", is(0)))
                .andExpect(jsonPath("$.skipped", is(0)));

        // 3. Preview with duplicates and missing city
        String mixedCsv = String.join("\n",
                "osm_id,name,category,city,address,phone,email,website,source_url,latitude,longitude",
                "node/101,Abaca Cafe,Cafe,Cebu City,\"IT Park, Lahug, Cebu City\",,,,https://www.openstreetmap.org/node/101,10.3301,123.9062",
                "node/888,Lantern Bay Hotel,Hotel,,\"Pier 1, Cebu\",,,,https://www.openstreetmap.org/node/888,10.30,123.90",
                "node/999,Harbor Bistro,Restaurant,Cebu City,\"12 Acacia St, Cebu City\",,,,https://www.openstreetmap.org/node/999,10.31,123.89"
        );
        MockMultipartFile mixedFile = new MockMultipartFile(
                "file", "mixed.csv", "text/csv", mixedCsv.getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/leads/import/preview").file(mixedFile))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.readyCount", is(1)))
                .andExpect(jsonPath("$.duplicateCount", is(1)))
                .andExpect(jsonPath("$.missingCityCount", is(1)));

        // 4. List & filter
        MvcResult listRes = mockMvc.perform(get("/api/leads")
                        .param("city", "Cebu City")
                        .param("category", "Cafe")
                        .param("search", "abaca")
                        .param("sort", "name,asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.totalElements", is(1)))
                .andExpect(jsonPath("$.content[0].name", is("Abaca Cafe")))
                .andExpect(jsonPath("$.content[0].reviewed", is(false)))
                .andReturn();

        JsonNode listJson = objectMapper.readTree(listRes.getResponse().getContentAsString());
        String id = listJson.get("content").get(0).get("id").asText();

        // 5. Patch status, reviewed, followUpDate, appendNote, and phone
        String dueToday = LocalDate.now().toString();
        String patchBody = """
                {
                  "status": "Contacted",
                  "reviewed": true,
                  "followUpDate": "%s",
                  "appendNote": "Spoke with manager, \\"send menu deck\\".",
                  "phone": "+63 32 999 0000"
                }
                """.formatted(dueToday);
        mockMvc.perform(patch("/api/leads/{id}", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(patchBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("Contacted")))
                .andExpect(jsonPath("$.reviewed", is(true)))
                .andExpect(jsonPath("$.followUpDate", is(dueToday)))
                .andExpect(jsonPath("$.noteHistory", hasSize(1)))
                .andExpect(jsonPath("$.phone", is("+63 32 999 0000")))
                .andExpect(jsonPath("$.sourceUrl", is("https://www.openstreetmap.org/node/101")));

        // 6. Re-import preserves status, reviewed, and notes on upsert
        mockMvc.perform(multipart("/api/leads/import").file(sampleCsv()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.inserted", is(0)))
                .andExpect(jsonPath("$.updated", is(3)));

        mockMvc.perform(get("/api/leads/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("Contacted")))
                .andExpect(jsonPath("$.reviewed", is(true)))
                .andExpect(jsonPath("$.notes", containsString("Spoke with manager")));

        // 7. Export filtered CSV reflects saved edits
        mockMvc.perform(get("/api/leads/export")
                        .param("city", "Cebu City")
                        .param("category", "Cafe"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("leads-export.csv")))
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(content().string(containsString("Abaca Cafe")))
                .andExpect(content().string(containsString("Contacted")))
                .andExpect(content().string(containsString("Reviewed")));

        // 8. Stats & quick filters
        mockMvc.perform(get("/api/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total", is(3)))
                .andExpect(jsonPath("$.pendingReview", is(2)))
                .andExpect(jsonPath("$.followUpsDue", is(1)));

        mockMvc.perform(get("/api/leads").param("reviewed", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements", is(2)));

        mockMvc.perform(get("/api/leads").param("followUpDue", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements", is(1)));
    }

    @Test
    void discoveryAndBulkSaveAndValidation() throws Exception {
        // Discovery reads cached Cebu City data
        mockMvc.perform(get("/api/discovery")
                        .param("location", "Cebu City")
                        .param("category", "All")
                        .param("target", "15"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results", hasSize(greaterThan(0))));

        // Bulk save with duplicate prevention
        String bulkPayload = """
                {
                  "leads": [
                    {
                      "osmId": "node/7001",
                      "name": "Cove Espresso",
                      "category": "Cafe",
                      "city": "Cebu City",
                      "address": "14 Escario St, Cebu City",
                      "sourceUrl": "https://www.openstreetmap.org/node/7001"
                    },
                    {
                      "osmId": "node/7001",
                      "name": "Cove Espresso",
                      "category": "Cafe",
                      "city": "Cebu City",
                      "address": "14 Escario St, Cebu City",
                      "sourceUrl": "https://www.openstreetmap.org/node/7001"
                    }
                  ]
                }
                """;
        mockMvc.perform(post("/api/leads/bulk")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bulkPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.inserted", is(1)))
                .andExpect(jsonPath("$.duplicates", is(1)));

        // Not found and validation checks
        mockMvc.perform(get("/api/leads/{id}", UUID.randomUUID()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error", is("NOT_FOUND")));

        String createBody = """
                {
                  "name": "Test Bistro",
                  "category": "Restaurant",
                  "city": "Cebu City",
                  "address": "1 Main St",
                  "sourceUrl": "https://www.openstreetmap.org/node/999"
                }
                """;
        MvcResult created = mockMvc.perform(post("/api/leads")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andReturn();
        String id = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(patch("/api/leads/{id}", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"not-an-email\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", is("VALIDATION")))
                .andExpect(jsonPath("$.fields.email", is("must be a valid email")));

        mockMvc.perform(delete("/api/leads/{id}", id))
                .andExpect(status().isNoContent());
    }
}
