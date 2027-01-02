package com.tazatokri.delivery;

import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.tazatokri.payment.RazorpayGateway;
import com.tazatokri.shop.SettingHistoryService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

@RestController
public class StoreSettingsController {

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");

    public record StoreSettingsDto(
            List<String> pincodes,
            BigDecimal minOrder,
            BigDecimal deliveryFee,
            BigDecimal freeDeliveryAbove,
            String cutoffTime,
            boolean storeOpen,
            boolean onlinePaymentAvailable,
            /** The delivery rounds, for "today, 5 to 8 pm". */
            DeliveryHoursService.Hours deliveryHours) {

        public StoreSettingsDto(
                List<String> pincodes,
                BigDecimal minOrder,
                BigDecimal deliveryFee,
                BigDecimal freeDeliveryAbove,
                String cutoffTime,
                boolean storeOpen) {
            this(pincodes, minOrder, deliveryFee, freeDeliveryAbove, cutoffTime, storeOpen, false, null);
        }

        static StoreSettingsDto from(DeliveryRules.Snapshot s, boolean onlinePaymentAvailable,
                DeliveryHoursService.Hours deliveryHours) {
            return new StoreSettingsDto(
                    s.pincodes(),
                    s.minOrder(),
                    s.fee(),
                    s.freeAbove(),
                    s.cutoff().format(TIME_FMT),
                    s.storeOpen(),
                    onlinePaymentAvailable,
                    deliveryHours);
        }
    }

    public record UpdateStoreSettingsRequest(
            @NotNull(message = "PIN codes list is required")
            List<@NotBlank(message = "PIN code cannot be blank") String> pincodes,

            @NotNull(message = "Minimum order amount is required")
            @DecimalMin(value = "0", message = "Minimum order amount cannot be negative")
            BigDecimal minOrder,

            @NotNull(message = "Delivery fee is required")
            @DecimalMin(value = "0", message = "Delivery fee cannot be negative")
            BigDecimal deliveryFee,

            @NotNull(message = "Free-delivery threshold is required")
            @DecimalMin(value = "0", message = "Free-delivery threshold cannot be negative")
            BigDecimal freeDeliveryAbove,

            @NotBlank(message = "Cutoff time is required")
            String cutoffTime,

            boolean storeOpen) {}

    private final DeliveryRules rules;
    private final RazorpayGateway razorpayGateway;

    public StoreSettingsController(DeliveryRules rules) {
        this(rules, null);
    }

    @Autowired
    public StoreSettingsController(DeliveryRules rules, @Autowired(required = false) RazorpayGateway razorpayGateway) {
        this.rules = rules;
        this.razorpayGateway = razorpayGateway;
    }

    /** Optional, so tests without it keep the day only. */
    private DeliveryHoursService hours;

    @Autowired(required = false)
    public void setHours(DeliveryHoursService hours) {
        this.hours = hours;
    }

    /** Optional, so tests without it need no history. */
    private SettingHistoryService history;

    @Autowired(required = false)
    public void setHistory(SettingHistoryService history) {
        this.history = history;
    }

    /** The settings as the history names them. */
    private static Map<String, Object> named(DeliveryRules.Snapshot s) {
        Map<String, Object> all = new LinkedHashMap<>();
        all.put("storeOpen", s.storeOpen());
        all.put("cutoffTime", s.cutoff().format(TIME_FMT));
        all.put("minOrder", s.minOrder());
        all.put("deliveryFee", s.fee());
        all.put("freeDeliveryAbove", s.freeAbove());
        return all;
    }

    private static Map<String, Object> named(DeliveryHoursService.Hours h) {
        Map<String, Object> all = new LinkedHashMap<>();
        all.put("deliveryHoursShown", h.shown());
        all.put("morningRound", h.morningFrom() + " - " + h.morningTo());
        all.put("eveningRound", h.eveningFrom() + " - " + h.eveningTo());
        return all;
    }

    private StoreSettingsDto answer(DeliveryRules.Snapshot snapshot) {
        return StoreSettingsDto.from(snapshot, isOnlinePaymentAvailable(), hours == null ? null : hours.current());
    }

    private boolean isOnlinePaymentAvailable() {
        return razorpayGateway != null && razorpayGateway.isConfigured();
    }

    @GetMapping("/api/owner/settings")
    @PreAuthorize("hasRole('OWNER')")
    public StoreSettingsDto getOwnerSettings() {
        return answer(rules.getSnapshot());
    }

    @PutMapping("/api/owner/settings")
    @PreAuthorize("hasRole('OWNER')")
    public StoreSettingsDto updateOwnerSettings(@Valid @RequestBody UpdateStoreSettingsRequest req) {
        Map<String, Object> before = named(rules.getSnapshot());
        DeliveryRules.Snapshot updated = rules.updateSettings(
                req.pincodes(),
                req.minOrder(),
                req.deliveryFee(),
                req.freeDeliveryAbove(),
                req.cutoffTime(),
                req.storeOpen());
        if (history != null) history.record(before, named(updated));
        return answer(updated);
    }

    @PutMapping("/api/owner/settings/delivery-hours")
    @PreAuthorize("hasRole('OWNER')")
    public StoreSettingsDto updateDeliveryHours(@RequestBody DeliveryHoursService.Hours wanted) {
        Map<String, Object> before = named(hours.current());
        DeliveryHoursService.Hours saved = hours.save(wanted);
        if (history != null) history.record(before, named(saved));
        return answer(rules.getSnapshot());
    }

    @GetMapping("/api/public/store-settings")
    public StoreSettingsDto getPublicSettings() {
        return answer(rules.getSnapshot());
    }
}
