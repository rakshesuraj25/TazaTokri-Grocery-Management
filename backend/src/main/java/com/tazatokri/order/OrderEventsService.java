package com.tazatokri.order;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicBoolean;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Lightweight Server-Sent Events (SSE) broadcaster for live order, payment, and delivery updates.
 * Events are dispatched only after the database transaction commits so the database remains the
 * single source of truth; clients re-fetch authoritative state on receipt or reconnect.
 */
@Service
public class OrderEventsService {

    private static final Logger log = LoggerFactory.getLogger(OrderEventsService.class);
    private static final long EMITTER_TIMEOUT_MS = 15 * 60 * 1000L;

    public record OrderEvent(
            Long orderId,
            Long customerId,
            String dailyToken,
            String status,
            String paymentStatus,
            String deliveryStatus,
            String eventType,
            Instant emittedAt) {}

    private record Subscriber(SseEmitter emitter, Long customerIdOrNullForOps, AtomicBoolean closed) {
        boolean markClosedAndRemove(List<Subscriber> subscribers) {
            if (closed.compareAndSet(false, true)) {
                subscribers.remove(this);
                return true;
            }
            return false;
        }
    }

    private final List<Subscriber> subscribers = new CopyOnWriteArrayList<>();

    public SseEmitter subscribeOps() {
        return register(null);
    }

    public SseEmitter subscribeCustomer(Long customerId) {
        return register(customerId);
    }

    protected SseEmitter createEmitter(long timeoutMs) {
        return new SseEmitter(timeoutMs);
    }

    private SseEmitter register(Long customerIdOrNullForOps) {
        SseEmitter emitter = createEmitter(EMITTER_TIMEOUT_MS);
        Subscriber sub = new Subscriber(emitter, customerIdOrNullForOps, new AtomicBoolean(false));
        subscribers.add(sub);
        emitter.onCompletion(() -> sub.markClosedAndRemove(subscribers));
        emitter.onTimeout(() -> {
            sub.markClosedAndRemove(subscribers);
            completeQuietly(emitter);
        });
        emitter.onError(ex -> sub.markClosedAndRemove(subscribers));

        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data(Map.of("connectedAt", Instant.now().toString())));
        } catch (IOException | IllegalStateException ex) {
            log.debug("Closing SSE subscriber after initial send failure: {}", ex.getMessage());
            sub.markClosedAndRemove(subscribers);
            completeQuietly(emitter);
        }
        return emitter;
    }

    public void publishAfterCommit(CustomerOrder order, String eventType) {
        if (order == null || order.getId() == null) {
            return;
        }
        OrderEvent event = new OrderEvent(
                order.getId(),
                order.getCustomerId(),
                order.getDailyToken(),
                order.getStatus() != null ? order.getStatus().name() : null,
                order.getPaymentStatus() != null ? order.getPaymentStatus().name() : null,
                order.getDeliveryStatus() != null ? order.getDeliveryStatus().name() : null,
                eventType,
                Instant.now());

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    dispatch(event);
                }
            });
        } else {
            dispatch(event);
        }
    }

    void dispatch(OrderEvent event) {
        for (Subscriber sub : subscribers) {
            if (sub.closed().get()) {
                continue;
            }
            if (sub.customerIdOrNullForOps() != null
                    && !sub.customerIdOrNullForOps().equals(event.customerId())) {
                continue;
            }
            try {
                sub.emitter().send(SseEmitter.event()
                        .id(event.orderId() + "-" + event.emittedAt().toEpochMilli())
                        .name("order-updated")
                        .data(event));
            } catch (IOException | IllegalStateException ex) {
                log.debug("Removing disconnected SSE subscriber after send failure: {}", ex.getMessage());
                sub.markClosedAndRemove(subscribers);
                completeQuietly(sub.emitter());
            } catch (Exception ex) {
                log.warn("Removing SSE subscriber after unexpected send error: {}", ex.getMessage(), ex);
                sub.markClosedAndRemove(subscribers);
                completeQuietly(sub.emitter());
            }
        }
    }

    public int activeSubscribers() {
        return subscribers.size();
    }

    @org.springframework.scheduling.annotation.Scheduled(initialDelay = 25_000, fixedDelay = 25_000)
    public void sendHeartbeat() {
        if (subscribers.isEmpty()) {
            return;
        }
        for (Subscriber sub : subscribers) {
            if (sub.closed().get()) {
                continue;
            }
            try {
                sub.emitter().send(SseEmitter.event().comment("keepalive"));
            } catch (IOException | IllegalStateException ex) {
                log.debug("Removing disconnected SSE subscriber during keepalive: {}", ex.getMessage());
                sub.markClosedAndRemove(subscribers);
                completeQuietly(sub.emitter());
            } catch (Exception ex) {
                log.warn("Removing SSE subscriber after unexpected keepalive error: {}", ex.getMessage(), ex);
                sub.markClosedAndRemove(subscribers);
                completeQuietly(sub.emitter());
            }
        }
    }

    private static void completeQuietly(SseEmitter emitter) {
        try {
            emitter.complete();
        } catch (Exception ignored) {
            // Emitter may already be completed or its async context closed after client disconnect
        }
    }
}
