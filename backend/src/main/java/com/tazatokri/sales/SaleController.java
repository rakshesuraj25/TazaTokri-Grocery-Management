package com.tazatokri.sales;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/sales")
public class SaleController {

    private final SaleService service;
    private final OfflineSaleService offline;

    public SaleController(SaleService service, OfflineSaleService offline) {
        this.service = service;
        this.offline = offline;
    }

    /** A bill that was made without internet and waited on the phone. */
    @PostMapping("/offline")
    @PreAuthorize("hasAnyRole('OWNER','STAFF')")
    @ResponseStatus(HttpStatus.CREATED)
    public SaleResponse saveOffline(@Valid @RequestBody OfflineSaleRequest req, Authentication auth) {
        if (req.today() && auth.getAuthorities().stream().noneMatch(a -> "ROLE_OWNER".equals(a.getAuthority()))) {
            throw new AccessDeniedException("Only the owner can move a bill to today");
        }
        return offline.save(req, auth.getName());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER','STAFF')")
    @ResponseStatus(HttpStatus.CREATED)
    public SaleResponse create(@Valid @RequestBody SaleRequest req, Authentication auth) {
        return service.create(req, auth.getName());
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER','STAFF')")
    public List<SaleResponse> list(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.listForDate(date);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasRole('OWNER')")
    public SaleResponse cancel(@PathVariable Long id, @Valid @RequestBody CancelSaleRequest req,
            Authentication auth) {
        return service.cancel(id, req.reason(), auth.getName());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER','STAFF')")
    public SaleResponse get(@PathVariable Long id) { return service.get(id); }
}