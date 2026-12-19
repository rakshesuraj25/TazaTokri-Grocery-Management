package com.tazatokri.delivery;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeliveryServiceablePincodeService {

    private final DeliveryServiceablePincodeRepository repository;
    private final DeliveryServiceabilityStateRepository stateRepository;

    public DeliveryServiceablePincodeService(DeliveryServiceablePincodeRepository repository) {
        this(repository, null);
    }

    @Autowired
    public DeliveryServiceablePincodeService(
            DeliveryServiceablePincodeRepository repository,
            @Autowired(required = false) DeliveryServiceabilityStateRepository stateRepository) {
        this.repository = repository;
        this.stateRepository = stateRepository;
    }

    @Transactional
    public List<String> loadOrSeed(List<String> fallbackPincodes) {
        List<DeliveryServiceablePincode> existing = repository.findAllByOrderByIdAsc();
        boolean alreadyInitialized = stateRepository != null && stateRepository
                .findById(DeliveryServiceabilityState.SINGLETON_ID)
                .map(DeliveryServiceabilityState::isInitialized)
                .orElse(false);

        if (alreadyInitialized || !existing.isEmpty()) {
            markInitializedIfNeeded(alreadyInitialized);
            return existing.stream()
                    .map(DeliveryServiceablePincode::getPincode)
                    .toList();
        }

        Set<String> seeded = new LinkedHashSet<>();
        if (fallbackPincodes != null) {
            for (String raw : fallbackPincodes) {
                if (DeliveryRules.isValidIndianPincode(raw)) {
                    seeded.add(raw.trim());
                }
            }
        }
        if (seeded.isEmpty()) {
            seeded.add("411026");
            seeded.add("411039");
        }
        List<DeliveryServiceablePincode> toSave = seeded.stream()
                .map(DeliveryServiceablePincode::new)
                .toList();
        repository.saveAll(toSave);
        markInitializedIfNeeded(false);
        return List.copyOf(new ArrayList<>(seeded));
    }

    @Transactional
    public void replaceAll(List<String> validatedPincodes) {
        List<DeliveryServiceablePincode> existing = repository.findAllByOrderByIdAsc();
        Set<String> targetSet = new LinkedHashSet<>(validatedPincodes == null ? List.of() : validatedPincodes);
        Set<String> existingSet = existing.stream()
                .map(DeliveryServiceablePincode::getPincode)
                .collect(Collectors.toCollection(LinkedHashSet::new));

        List<DeliveryServiceablePincode> toDelete = existing.stream()
                .filter(e -> !targetSet.contains(e.getPincode()))
                .toList();
        if (!toDelete.isEmpty()) {
            repository.deleteAllInBatch(toDelete);
        }

        List<DeliveryServiceablePincode> toInsert = targetSet.stream()
                .filter(pin -> !existingSet.contains(pin))
                .map(DeliveryServiceablePincode::new)
                .toList();
        if (!toInsert.isEmpty()) {
            repository.saveAll(toInsert);
        }
        markInitializedIfNeeded(false);
    }

    private void markInitializedIfNeeded(boolean alreadyInitialized) {
        if (stateRepository == null || alreadyInitialized) {
            return;
        }
        stateRepository.findById(DeliveryServiceabilityState.SINGLETON_ID)
                .ifPresentOrElse(
                        s -> {
                            if (!s.isInitialized()) {
                                s.setInitialized(true);
                                stateRepository.save(s);
                            }
                        },
                        () -> stateRepository.save(
                                new DeliveryServiceabilityState(DeliveryServiceabilityState.SINGLETON_ID, true)));
    }
}
