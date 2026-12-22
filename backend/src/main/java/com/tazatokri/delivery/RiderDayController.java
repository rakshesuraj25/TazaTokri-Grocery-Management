package com.tazatokri.delivery;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tazatokri.delivery.RiderOperationsService.RiderDayDto;

/** Read-only: the signed-in rider's own end-of-day numbers. */
@RestController
public class RiderDayController {

    private final RiderOperationsService service;

    public RiderDayController(RiderOperationsService service) {
        this.service = service;
    }

    @GetMapping("/api/delivery/my-day")
    @PreAuthorize("hasRole('DELIVERY')")
    public RiderDayDto myDay(Authentication auth) {
        return service.myDay(auth.getName());
    }
}
