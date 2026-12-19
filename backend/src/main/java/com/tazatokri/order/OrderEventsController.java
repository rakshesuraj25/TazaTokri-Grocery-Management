package com.tazatokri.order;

import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.user.UserRepository;

@RestController
public class OrderEventsController {

    private final OrderEventsService events;
    private final UserRepository users;

    public OrderEventsController(OrderEventsService events, UserRepository users) {
        this.events = events;
        this.users = users;
    }

    @GetMapping(value = "/api/orders/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @PreAuthorize("hasAnyRole('OWNER','STAFF','DELIVERY')")
    public SseEmitter streamOps() {
        return events.subscribeOps();
    }

    @GetMapping(value = "/api/customer/orders/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @PreAuthorize("hasRole('CUSTOMER')")
    public SseEmitter streamCustomer(Authentication auth) {
        Long customerId = users.findByPhone(auth.getName())
                .orElseThrow(() -> new BadRequestException("Unknown user"))
                .getId();
        return events.subscribeCustomer(customerId);
    }
}
