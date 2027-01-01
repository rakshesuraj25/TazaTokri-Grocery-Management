package com.tazatokri.delivery;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.tazatokri.delivery.DeliveryDtos.CustomerDeliveryOtpResponse;

/** Lets the customer obtain the delivery code to read out to the rider at the doorstep. */
@RestController
@PreAuthorize("hasRole('CUSTOMER')")
public class CustomerDeliveryOtpController {

	private final DeliveryService service;

	public CustomerDeliveryOtpController(DeliveryService service) {
		this.service = service;
	}

	@PostMapping("/api/customer/orders/{orderId}/delivery-otp")
	public CustomerDeliveryOtpResponse issue(@PathVariable Long orderId,
			@RequestParam(defaultValue = "false") boolean fresh, Authentication auth) {
		return service.issueCustomerOtp(orderId, auth.getName(), fresh);
	}
}
