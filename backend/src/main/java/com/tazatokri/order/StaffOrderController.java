package com.tazatokri.order;

import org.springframework.web.bind.annotation.DeleteMapping;
import java.math.BigDecimal;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/orders")
@PreAuthorize("hasAnyRole('OWNER','STAFF')")
public class StaffOrderController {

    public record ReplaceRequest(@NotNull Long vegetableId,
            @NotNull @DecimalMin("0.001") @Digits(integer = 4, fraction = 3) BigDecimal quantity) {}

    private final OrderFlowService service;
    private final OrderReplacementService replacements;

    public StaffOrderController(OrderFlowService service, OrderReplacementService replacements) {
        this.service = service;
        this.replacements = replacements;
    }

    /** Packs another vegetable in place of one that is not there. */
    @PostMapping("/{id}/items/{missingId}/replacement")
    public OrderResponse replace(@PathVariable Long id, @PathVariable Long missingId,
                                 @Valid @RequestBody ReplaceRequest req, Authentication auth) {
        return replacements.replace(id, missingId, req.vegetableId(), req.quantity(), auth.getName());
    }

    @DeleteMapping("/{id}/items/{missingId}/replacement")
    public OrderResponse undoReplace(@PathVariable Long id, @PathVariable Long missingId, Authentication auth) {
        return replacements.undo(id, missingId, auth.getName());
    }

    @GetMapping
    public List<OrderResponse> list(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(required = false) String token,
            @RequestParam(defaultValue = "false") boolean open) {
        return open ? service.listOpen() : service.listForStaff(date, status, token);
    }

    @GetMapping("/tokens")
    public List<OrderResponse> tokenHistory(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.tokenHistory(from, to);
    }

    @GetMapping("/{id}")
    public OrderResponse get(@PathVariable Long id) { return service.getForStaff(id); }

    @GetMapping("/{id}/history")
    public List<OrderLifecycleAuditService.OrderHistoryResponse> history(@PathVariable Long id) {
        return service.historyForStaff(id);
    }

    @PostMapping("/{id}/confirm")
    public OrderResponse confirm(@PathVariable Long id, Authentication auth) {
        return service.confirm(id, auth != null ? auth.getName() : null);
    }

    @PostMapping("/{id}/pack")
    public OrderResponse pack(@PathVariable Long id, @Valid @RequestBody PackRequest req,
                              Authentication auth) {
        return service.pack(id, req, auth.getName());
    }

    @PostMapping("/{id}/cancel")
    public OrderResponse cancel(@PathVariable Long id, @Valid @RequestBody CancelRequest req,
                                Authentication auth) {
        boolean owner = auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_OWNER"));
        return service.cancelByStaff(id, req.reason(), auth.getName(), owner);
    }
}