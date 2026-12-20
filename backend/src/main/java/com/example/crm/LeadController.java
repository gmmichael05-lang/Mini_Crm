package com.example.crm;

import com.example.crm.dto.BulkSaveRequest;
import com.example.crm.dto.BulkSaveResult;
import com.example.crm.dto.FilterOptions;
import com.example.crm.dto.ImportPreviewResponse;
import com.example.crm.dto.ImportResult;
import com.example.crm.dto.LeadCreateRequest;
import com.example.crm.dto.LeadResponse;
import com.example.crm.dto.LeadUpdateRequest;
import com.example.crm.dto.PageResponse;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.io.IOException;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/leads")
public class LeadController {

    private final LeadService service;

    public LeadController(LeadService service) {
        this.service = service;
    }

    @GetMapping
    public PageResponse<LeadResponse> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Boolean reviewed,
            @RequestParam(required = false) Boolean followUpDue,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "name,asc") String sort
    ) {
        return service.list(search, city, category, status, reviewed, followUpDue, page, size, sort);
    }

    @GetMapping("/filters")
    public FilterOptions filters() {
        return service.filterOptions();
    }

    @GetMapping("/export")
    public void export(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Boolean reviewed,
            @RequestParam(required = false) Boolean followUpDue,
            HttpServletResponse response
    ) throws IOException {
        response.setContentType("text/csv; charset=UTF-8");
        response.setHeader("Content-Disposition", "attachment; filename=\"leads-export.csv\"");
        service.writeCsv(response.getWriter(), search, city, category, status, reviewed, followUpDue);
    }

    @PostMapping("/import/preview")
    public ImportPreviewResponse previewCsv(@RequestParam("file") MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new BadCsvException("Please upload a non-empty CSV file");
        }
        return service.previewCsv(file.getInputStream());
    }

    @PostMapping("/import")
    public ImportResult importCsv(@RequestParam("file") MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new BadCsvException("Please upload a non-empty CSV file");
        }
        return service.importCsv(file.getInputStream());
    }

    @PostMapping("/bulk")
    @ResponseStatus(HttpStatus.CREATED)
    public BulkSaveResult saveBulk(@RequestBody BulkSaveRequest request) {
        return service.saveBulk(request != null ? request.leads() : null);
    }

    @GetMapping("/{id}")
    public LeadResponse get(@PathVariable UUID id) {
        return service.get(id);
    }

    @PatchMapping("/{id}")
    public LeadResponse update(@PathVariable UUID id, @Valid @RequestBody LeadUpdateRequest request) {
        return service.update(id, request);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public LeadResponse create(@Valid @RequestBody LeadCreateRequest request) {
        return service.create(request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id);
    }
}
