package com.tazatokri.delivery;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface DeliveryServiceablePincodeRepository extends JpaRepository<DeliveryServiceablePincode, Long> {

    List<DeliveryServiceablePincode> findAllByOrderByIdAsc();
}
