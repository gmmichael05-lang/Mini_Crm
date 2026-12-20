package com.example.crm;

import com.example.crm.dto.StatsResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/stats")
public class StatsController {

    private final LeadService service;

    public StatsController(LeadService service) {
        this.service = service;
    }

    @GetMapping
    public StatsResponse stats() {
        return service.stats();
    }
}
