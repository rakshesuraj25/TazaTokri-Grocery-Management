package com.tazatokri.payment;

import java.util.List;
import java.util.Map;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/payments/refunds")
@PreAuthorize("hasRole('OWNER')")
public class RefundController {

    private final RefundService service;
    public RefundController(RefundService service) { this.service = service; }

    @PostMapping("/process")
    public Map<String, Integer> process() {
        return Map.of("refunded", service.processPending());
    }

    @GetMapping("/failed")
    public List<RefundService.FailedRefund> failed() {
        return service.listFailed();
    }

    @PostMapping("/{id}/retry")
    public void retry(@PathVariable Long id) {
        service.retry(id);
    }
}
