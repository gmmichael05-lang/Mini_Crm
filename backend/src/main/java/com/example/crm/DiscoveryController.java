package com.example.crm;

import com.example.crm.dto.DiscoveryResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/discovery")
public class DiscoveryController {

    private final DiscoveryService service;

    public DiscoveryController(DiscoveryService service) {
        this.service = service;
    }

    @GetMapping
    public DiscoveryResponse search(
            @RequestParam(defaultValue = "Cebu City") String location,
            @RequestParam(defaultValue = "All") String category,
            @RequestParam(defaultValue = "100") int target,
            @RequestParam(defaultValue = "false") boolean live
    ) {
        return service.discover(location, category, target, live);
    }
}
