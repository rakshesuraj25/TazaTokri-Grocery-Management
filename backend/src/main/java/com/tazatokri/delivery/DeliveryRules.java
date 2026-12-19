package com.tazatokri.delivery;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Properties;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.tazatokri.common.BadRequestException;

@Component
public class DeliveryRules {

    private static final Logger log = LoggerFactory.getLogger(DeliveryRules.class);
    public static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    public static final String INDIAN_PIN_REGEX = "^[1-9][0-9]{5}$";
    public static final Pattern INDIAN_PIN_PATTERN = Pattern.compile(INDIAN_PIN_REGEX);
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");

    public record Snapshot(
            List<String> pincodes,
            BigDecimal minOrder,
            BigDecimal fee,
            BigDecimal freeAbove,
            LocalTime cutoff,
            boolean storeOpen) {}

    private final AtomicReference<Snapshot> current;
    private final Path settingsPath;
    private final Clock clock;
    private final DeliveryServiceablePincodeService pincodeService;
    private final StoreSettingsRepository settingsRepository;

    public DeliveryRules(
            List<String> pincodes,
            BigDecimal minOrder,
            BigDecimal fee,
            BigDecimal freeAbove,
            String cutoff) {
        this(pincodes, minOrder, fee, freeAbove, cutoff, null, Clock.system(IST), null);
    }

    public DeliveryRules(
            List<String> pincodes,
            BigDecimal minOrder,
            BigDecimal fee,
            BigDecimal freeAbove,
            String cutoff,
            String settingsFile) {
        this(pincodes, minOrder, fee, freeAbove, cutoff, settingsFile, Clock.system(IST), null);
    }

    public DeliveryRules(
            List<String> pincodes,
            BigDecimal minOrder,
            BigDecimal fee,
            BigDecimal freeAbove,
            String cutoff,
            String settingsFile,
            Clock clock) {
        this(pincodes, minOrder, fee, freeAbove, cutoff, settingsFile, clock, null);
    }

    public DeliveryRules(
            List<String> pincodes,
            BigDecimal minOrder,
            BigDecimal fee,
            BigDecimal freeAbove,
            String cutoff,
            String settingsFile,
            Clock clock,
            DeliveryServiceablePincodeService pincodeService) {
        this(pincodes, minOrder, fee, freeAbove, cutoff, settingsFile, clock, pincodeService, null);
    }

    @Autowired
    public DeliveryRules(
            @Value("${app.delivery.pincodes:}") List<String> pincodes, // legacy list; serviceability is format-based
            @Value("${app.delivery.min-order}") BigDecimal minOrder,
            @Value("${app.delivery.fee}") BigDecimal fee,
            @Value("${app.delivery.free-above}") BigDecimal freeAbove,
            @Value("${app.delivery.cutoff-time}") String cutoff,
            @Value("${app.settings.file:}") String settingsFile,
            Clock clock,
            @Autowired(required = false) DeliveryServiceablePincodeService pincodeService,
            @Autowired(required = false) StoreSettingsRepository settingsRepository) {
        this.settingsRepository = settingsRepository;
        this.settingsPath = (settingsFile != null && !settingsFile.isBlank())
                ? Paths.get(settingsFile).toAbsolutePath().normalize()
                : null;
        this.clock = clock != null ? clock : Clock.system(IST);
        this.pincodeService = pincodeService;

        Snapshot initial = buildValidatedSnapshot(
                pincodes, minOrder, fee, freeAbove, cutoff, true);

        Snapshot loaded = tryLoadPersisted(initial);
        Snapshot effective = loaded != null ? loaded : initial;

        // Settings saved by the owner in the database win over the legacy file and configured defaults.
        if (settingsRepository != null) {
            StoreSettings saved = settingsRepository.findById(StoreSettings.SINGLETON_ID).orElse(null);
            if (saved != null) {
                effective = buildValidatedSnapshot(
                        effective.pincodes(),
                        saved.getMinOrder(),
                        saved.getDeliveryFee(),
                        saved.getFreeAbove(),
                        saved.getCutoffTime(),
                        saved.isStoreOpen());
            }
        }

        if (this.pincodeService != null) {
            List<String> dbPincodes = this.pincodeService.loadOrSeed(effective.pincodes());
            effective = buildValidatedSnapshot(
                    dbPincodes,
                    effective.minOrder(),
                    effective.fee(),
                    effective.freeAbove(),
                    effective.cutoff().format(TIME_FMT),
                    effective.storeOpen());
        }

        this.current = new AtomicReference<>(effective);
    }

    public static boolean isValidIndianPincode(String pincode) {
        if (pincode == null) return false;
        return INDIAN_PIN_PATTERN.matcher(pincode.trim()).matches();
    }

    /**
     * Nationwide delivery serviceability: any valid 6-digit Indian PIN code
     * matching {@link #INDIAN_PIN_REGEX} is serviceable.
     */
    public boolean isServiceable(String pincode) {
        return isValidIndianPincode(pincode);
    }

    public BigDecimal minOrder() {
        return current.get().minOrder();
    }

    public BigDecimal feeFor(BigDecimal subtotal) {
        Snapshot s = current.get();
        return subtotal.compareTo(s.freeAbove()) >= 0 ? BigDecimal.ZERO : s.fee();
    }

    public LocalDate deliveryDateFor() {
        return deliveryDateFor(LocalDateTime.now(clock.withZone(IST)));
    }

    public LocalDate deliveryDateFor(LocalDateTime orderedAt) {
        LocalTime cutoff = current.get().cutoff();
        return orderedAt.toLocalTime().isBefore(cutoff)
                ? orderedAt.toLocalDate()
                : orderedAt.toLocalDate().plusDays(1);
    }

    public boolean isStoreOpen() {
        return current.get().storeOpen();
    }

    public Snapshot getSnapshot() {
        return current.get();
    }

    public synchronized Snapshot updateSettings(
            List<String> pincodes,
            BigDecimal minOrder,
            BigDecimal fee,
            BigDecimal freeAbove,
            String cutoffTime,
            boolean storeOpen) {
        Snapshot updated = buildValidatedSnapshot(pincodes, minOrder, fee, freeAbove, cutoffTime, storeOpen);
        if (pincodeService != null) {
            pincodeService.replaceAll(updated.pincodes());
        }
        if (settingsRepository != null) {
            // Fails loudly: the owner must not be told a change is saved when it is not.
            settingsRepository.save(new StoreSettings(updated.minOrder(), updated.fee(), updated.freeAbove(),
                    updated.cutoff().format(TIME_FMT), updated.storeOpen()));
        }
        persistSnapshot(updated);
        current.set(updated);
        return updated;
    }

    private Snapshot buildValidatedSnapshot(
            List<String> rawPincodes,
            BigDecimal minOrder,
            BigDecimal fee,
            BigDecimal freeAbove,
            String cutoffTime,
            boolean storeOpen) {
        if (rawPincodes == null) {
            throw new BadRequestException("PIN codes list is required");
        }
        Set<String> seen = new LinkedHashSet<>();
        for (String raw : rawPincodes) {
            String pin = raw == null ? "" : raw.trim();
            if (!INDIAN_PIN_PATTERN.matcher(pin).matches()) {
                throw new BadRequestException("Invalid 6-digit Indian PIN code: " + pin);
            }
            if (!seen.add(pin)) {
                throw new BadRequestException("Duplicate PIN code is not allowed: " + pin);
            }
        }
        if (minOrder == null || minOrder.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Minimum order amount cannot be negative");
        }
        if (fee == null || fee.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Delivery fee cannot be negative");
        }
        if (freeAbove == null || freeAbove.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Free-delivery threshold cannot be negative");
        }
        LocalTime parsedCutoff;
        try {
            parsedCutoff = LocalTime.parse(cutoffTime == null ? "" : cutoffTime.trim());
        } catch (DateTimeParseException ex) {
            throw new BadRequestException("Cutoff time must be a valid 24-hour time (HH:mm)");
        }
        return new Snapshot(
                List.copyOf(new ArrayList<>(seen)),
                minOrder,
                fee,
                freeAbove,
                parsedCutoff,
                storeOpen);
    }

    private Snapshot tryLoadPersisted(Snapshot fallback) {
        if (settingsPath == null || !Files.exists(settingsPath) || !Files.isRegularFile(settingsPath)) {
            return null;
        }
        try (var in = Files.newInputStream(settingsPath)) {
            Properties props = new Properties();
            props.load(in);
            String pinsRaw = props.getProperty("pincodes", "");
            List<String> pins = Arrays.stream(pinsRaw.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
            BigDecimal minOrd = new BigDecimal(props.getProperty("minOrder"));
            BigDecimal delFee = new BigDecimal(props.getProperty("fee"));
            BigDecimal freeAbv = new BigDecimal(props.getProperty("freeAbove"));
            String cut = props.getProperty("cutoffTime");
            boolean open = Boolean.parseBoolean(props.getProperty("storeOpen", "true"));
            return buildValidatedSnapshot(pins, minOrd, delFee, freeAbv, cut, open);
        } catch (Exception ex) {
            log.warn("Could not load persisted store settings from {}; using configured defaults.", settingsPath);
            return fallback;
        }
    }

    private void persistSnapshot(Snapshot s) {
        if (settingsPath == null) {
            return;
        }
        try {
            Path parent = settingsPath.getParent();
            if (parent != null) {
                Files.createDirectories(parent);
            }
            Path tmp = settingsPath.resolveSibling(settingsPath.getFileName().toString() + ".tmp");
            Properties props = new Properties();
            props.setProperty("pincodes", String.join(",", s.pincodes()));
            props.setProperty("minOrder", s.minOrder().toPlainString());
            props.setProperty("fee", s.fee().toPlainString());
            props.setProperty("freeAbove", s.freeAbove().toPlainString());
            props.setProperty("cutoffTime", s.cutoff().format(TIME_FMT));
            props.setProperty("storeOpen", String.valueOf(s.storeOpen()));
            try (var out = Files.newOutputStream(tmp)) {
                props.store(out, "TazaTokri Store Settings");
            }
            Files.move(tmp, settingsPath, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException ex) {
            log.warn("Could not persist store settings to {} ({}); keeping updated in-memory settings.",
                    settingsPath, ex.getMessage());
        }
    }
}
