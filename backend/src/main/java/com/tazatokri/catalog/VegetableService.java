package com.tazatokri.catalog;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.DuplicateResourceException;
import com.tazatokri.common.ResourceNotFoundException;
import com.tazatokri.delivery.DeliveryRules;

@Service
public class VegetableService {

    private final VegetableRepository vegetableRepository;
    private final CategoryRepository categoryRepository;
    private final AvailabilityChangeRepository availabilityChanges;

    public VegetableService(VegetableRepository vegetableRepository,
                            CategoryRepository categoryRepository,
                            AvailabilityChangeRepository availabilityChanges) {
        this.vegetableRepository = vegetableRepository;
        this.categoryRepository = categoryRepository;
        this.availabilityChanges = availabilityChanges;
    }

    /** The customers' list is kept in memory; it must be read again after a change. Optional for tests. */
    private CatalogCache catalogCache;

    @Autowired(required = false)
    public void setCatalogCache(CatalogCache catalogCache) {
        this.catalogCache = catalogCache;
    }

    private void catalogChanged() {
        if (catalogCache != null) catalogCache.changed();
    }

    @Transactional
    public VegetableResponse create(VegetableRequest req) {
        String name = normalize(req.nameEn());
        if (vegetableRepository.existsByNameEnIgnoreCase(name)) {
            throw new DuplicateResourceException("Vegetable already exists: " + name);
        }
        Category category = findActiveCategory(req.categoryId());
        validateUnits(req.units());

        Vegetable v = new Vegetable();
        v.setNameEn(name);
        v.setNameMr(optional(req.nameMr()));
        v.setNameHi(optional(req.nameHi()));
        v.setImageUrl(optional(req.imageUrl()));
        v.setCategory(category);
        v.setBaseUnit(req.baseUnit());

        for (UnitRequest u : req.units()) {
            VegetableUnit unit = new VegetableUnit();
            unit.setVegetable(v);
            unit.setLabel(normalize(u.label()));
            unit.setQuantityInBaseUnit(u.quantityInBaseUnit());
            unit.setDefaultOption(u.defaultOption());
            v.getUnits().add(unit);
        }
        catalogChanged();
        return VegetableResponse.from(vegetableRepository.save(v));
    }

    @Transactional
    public VegetableResponse update(Long id, VegetableUpdateRequest req) {
        Vegetable v = load(id);
        String name = normalize(req.nameEn());
        if (vegetableRepository.existsByNameEnIgnoreCaseAndIdNot(name, id)) {
            throw new DuplicateResourceException("Vegetable already exists: " + name);
        }
        v.setNameEn(name);
        v.setNameMr(optional(req.nameMr()));
        v.setNameHi(optional(req.nameHi()));
        // An own photo is changed only on its own way: this form may have been open since before the last photo.
        if (!VegetablePhotoService.isOwnPhoto(v.getImageUrl()) && !VegetablePhotoService.isOwnPhoto(req.imageUrl())) {
            v.setImageUrl(optional(req.imageUrl()));
        }
        v.setCategory(findActiveCategory(req.categoryId()));
        if (req.cameFrom() != null) {
            v.setCameFrom(optional(req.cameFrom()));
            v.setCameFromOn(v.getCameFrom() == null ? null : LocalDate.now(DeliveryRules.IST));
        }
        catalogChanged();
        return VegetableResponse.from(v);
    }

    @Transactional
    public VegetableResponse setAvailable(Long id, boolean available) {
        Vegetable v = load(id);
        switchAvailable(v, available);
        catalogChanged();
        return VegetableResponse.from(v);
    }

    @Transactional
    public VegetableResponse setActive(Long id, boolean active) {
        Vegetable v = load(id);
        // TODO: when active == false, reject if stock > 0 or open orders exist.
        v.setActive(active);
        if (!active) {
            switchAvailable(v, false);
        }
        catalogChanged();
        return VegetableResponse.from(v);
    }

    /** Changes availability and records the switch for the missed-sales report. No row when nothing changes. */
    private void switchAvailable(Vegetable v, boolean available) {
        if (v.isAvailable() == available) {
            return;
        }
        v.setAvailable(available);
        availabilityChanges.save(new AvailabilityChange(v.getId(), available, LocalDateTime.now()));
    }

    @Transactional(readOnly = true)
    public List<VegetableResponse> listActive() {
        return vegetableRepository.findByActiveTrueOrderByNameEnAsc().stream()
                .map(VegetableResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public VegetableResponse get(Long id) {
        return VegetableResponse.from(load(id));
    }

    // ---------- helpers ----------

    private Vegetable load(Long id) {
        return vegetableRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Vegetable not found: " + id));
    }

    private Category findActiveCategory(Long id) {
        Category c = categoryRepository.findById(id)
                .orElseThrow(() -> new BadRequestException("Category does not exist"));
        if (!c.isActive()) {
            throw new BadRequestException("Category is inactive");
        }
        return c;
    }

    private void validateUnits(List<UnitRequest> units) {
        long defaults = units.stream().filter(UnitRequest::defaultOption).count();
        if (defaults != 1) {
            throw new BadRequestException("Exactly one selling option must be the default");
        }
        Set<String> labels = new HashSet<>();
        for (UnitRequest u : units) {
            if (!labels.add(normalize(u.label()).toLowerCase())) {
                throw new BadRequestException("Duplicate selling option: " + u.label());
            }
        }
    }

    public static String normalize(String value) {
        return value.trim().replaceAll("\\s+", " ");
    }

    private String optional(String value) {
        return (value == null || value.isBlank()) ? null : normalize(value);
    }
}