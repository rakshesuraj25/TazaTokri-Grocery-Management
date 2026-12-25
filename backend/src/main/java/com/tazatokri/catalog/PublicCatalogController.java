package com.tazatokri.catalog;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/public/vegetables")
public class PublicCatalogController {

    private final PublicCatalogService service;
    private final CatalogCache cache;

    public PublicCatalogController(PublicCatalogService service, CatalogCache cache) {
        this.service = service;
        this.cache = cache;
    }

    @GetMapping
    public List<PublicVegetableResponse> list() {
        return cache.get(service::list);
    }
}