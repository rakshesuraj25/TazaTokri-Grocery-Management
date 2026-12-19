package com.tazatokri.user;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.delivery.DeliveryRules;

@Service
public class AddressService {

    private final AddressRepository addresses;
    private final UserRepository users;
    private final DeliveryRules rules;

    public AddressService(AddressRepository addresses, UserRepository users, DeliveryRules rules) {
        this.addresses = addresses;
        this.users = users;
        this.rules = rules;
    }

    @Transactional
    public AddressResponse create(String phone, AddressRequest req) {
        Long userId = userId(phone);
        String normalizedPincode = normalizeValidPincode(req.pincode());
        Address a = new Address();
        a.setUserId(userId);
        a.setLabel(req.label().trim());
        a.setLine1(req.line1().trim());
        a.setLine2(blankToNull(req.line2()));
        a.setLandmark(blankToNull(req.landmark()));
        a.setPincode(normalizedPincode);
        a.setDeliveryInstructions(blankToNull(req.deliveryInstructions()));
        a.setLatitude(req.latitude());
        a.setLongitude(req.longitude());
        a.setDefaultAddress(!addresses.existsByUserIdAndActiveTrue(userId));  // first one is default
        Address saved = addresses.save(a);
        return AddressResponse.from(saved, rules.isServiceable(saved.getPincode()));
    }

    @Transactional
    public AddressResponse update(String phone, Long addressId, AddressRequest req) {
        Long userId = userId(phone);
        String normalizedPincode = normalizeValidPincode(req.pincode());
        Address a = addresses.findByIdAndUserId(addressId, userId)
                .filter(Address::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Address not found: " + addressId));
        a.setLabel(req.label().trim());
        a.setLine1(req.line1().trim());
        a.setLine2(blankToNull(req.line2()));
        a.setLandmark(blankToNull(req.landmark()));
        a.setPincode(normalizedPincode);
        a.setDeliveryInstructions(blankToNull(req.deliveryInstructions()));
        a.setLatitude(req.latitude());
        a.setLongitude(req.longitude());
        Address saved = addresses.save(a);
        return AddressResponse.from(saved, rules.isServiceable(saved.getPincode()));
    }

    @Transactional(readOnly = true)
    public List<AddressResponse> list(String phone) {
        return addresses.findByUserIdAndActiveTrueOrderByIdDesc(userId(phone))
                .stream()
                .map(a -> AddressResponse.from(a, rules.isServiceable(a.getPincode())))
                .toList();
    }

    private String normalizeValidPincode(String rawPincode) {
        String pin = rawPincode == null ? "" : rawPincode.trim();
        if (!DeliveryRules.isValidIndianPincode(pin)) {
            throw new BadRequestException("Enter a valid 6-digit Indian PIN code");
        }
        return pin;
    }

    private Long userId(String phone) {
        return users.findByPhone(phone)
                .orElseThrow(() -> new BadRequestException("Unknown user")).getId();
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}
