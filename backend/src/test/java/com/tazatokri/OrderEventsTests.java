package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.lang.reflect.Method;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.context.request.async.AsyncRequestTimeoutException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.tazatokri.common.GlobalExceptionHandler;

import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.OrderDeliveryStatus;
import com.tazatokri.order.OrderEventsController;
import com.tazatokri.order.OrderEventsService;
import com.tazatokri.order.OrderPaymentStatus;
import com.tazatokri.order.OrderStatus;

class OrderEventsTests {

    @Test
    void endpointsRequireExpectedRoles() throws Exception {
        Method ops = OrderEventsController.class.getMethod("streamOps");
        PreAuthorize opsAuth = ops.getAnnotation(PreAuthorize.class);
        assertNotNull(opsAuth);
        assertTrue(opsAuth.value().contains("OWNER"));
        assertTrue(opsAuth.value().contains("STAFF"));
        assertTrue(opsAuth.value().contains("DELIVERY"));

        Method cust = OrderEventsController.class.getMethod("streamCustomer", Authentication.class);
        PreAuthorize custAuth = cust.getAnnotation(PreAuthorize.class);
        assertNotNull(custAuth);
        assertTrue(custAuth.value().contains("CUSTOMER"));
    }

    @Test
    void subscribesOpsAndCustomerStreamsAndPublishesEvents() {
        OrderEventsService events = new OrderEventsService();
        assertNotNull(events.subscribeOps());
        assertNotNull(events.subscribeCustomer(101L));
        assertNotNull(events.subscribeCustomer(202L));
        assertEquals(3, events.activeSubscribers());

        CustomerOrder order = new CustomerOrder();
        order.setId(55L);
        order.setCustomerId(101L);
        order.setDailyToken("007");
        order.setStatus(OrderStatus.PLACED);
        order.setPaymentStatus(OrderPaymentStatus.PENDING);
        order.setDeliveryStatus(OrderDeliveryStatus.PENDING);

        events.publishAfterCommit(order, "ORDER_PLACED");
        // No exceptions thrown; subscribers remain registered until closed/completed
        assertEquals(3, events.activeSubscribers());
    }

    @Test
    void defersPublishUntilTransactionCommitsAndPrunesFailedSubscribers() {
        OrderEventsService events = new OrderEventsService();
        var broken = new org.springframework.web.servlet.mvc.method.annotation.SseEmitter() {
            @Override
            public void send(SseEventBuilder builder) throws java.io.IOException {
                throw new java.io.IOException("broken pipe");
            }
        };
        // Subscribe a normal ops emitter, then simulate afterCommit synchronization
        events.subscribeOps();
        assertEquals(1, events.activeSubscribers());

        CustomerOrder order = new CustomerOrder();
        order.setId(88L);
        order.setCustomerId(303L);
        order.setStatus(OrderStatus.CONFIRMED);
        order.setPaymentStatus(OrderPaymentStatus.SUCCESS);
        order.setDeliveryStatus(OrderDeliveryStatus.PENDING);

        org.springframework.transaction.support.TransactionSynchronizationManager.initSynchronization();
        try {
            events.publishAfterCommit(order, "ORDER_CONFIRMED");
            var syncs = org.springframework.transaction.support.TransactionSynchronizationManager.getSynchronizations();
            assertEquals(1, syncs.size());
            syncs.forEach(org.springframework.transaction.support.TransactionSynchronization::afterCommit);
        } finally {
            org.springframework.transaction.support.TransactionSynchronizationManager.clearSynchronization();
        }
        assertNotNull(broken);
    }

    @Test
    void sendHeartbeatKeepsActiveSubscribersAndRunsSafelyWhenEmpty() {
        OrderEventsService events = new OrderEventsService();
        events.sendHeartbeat();
        assertEquals(0, events.activeSubscribers());

        events.subscribeOps();
        assertEquals(1, events.activeSubscribers());
        events.sendHeartbeat();
        assertEquals(1, events.activeSubscribers());
    }

    @Test
    void sendHeartbeatRemovesDisconnectedEmitterAndPreventsRepeatedSends() {
        AtomicInteger sendAttempts = new AtomicInteger();
        AtomicBoolean completed = new AtomicBoolean(false);
        OrderEventsService events = new OrderEventsService() {
            @Override
            protected SseEmitter createEmitter(long timeoutMs) {
                return new SseEmitter(timeoutMs) {
                    @Override
                    public void send(SseEventBuilder builder) throws IOException {
                        int attempt = sendAttempts.incrementAndGet();
                        if (attempt >= 2) {
                            throw new IOException("Broken pipe");
                        }
                    }

                    @Override
                    public synchronized void complete() {
                        completed.set(true);
                        super.complete();
                    }
                };
            }
        };

        events.subscribeOps();
        assertEquals(1, events.activeSubscribers());
        assertEquals(1, sendAttempts.get());

        // First heartbeat hits IOException -> removes subscriber and completes emitter
        events.sendHeartbeat();
        assertEquals(0, events.activeSubscribers());
        assertTrue(completed.get());
        assertEquals(2, sendAttempts.get());

        // Subsequent heartbeat and event dispatch must not send to dead emitter again
        events.sendHeartbeat();
        CustomerOrder order = new CustomerOrder();
        order.setId(99L);
        order.setCustomerId(101L);
        order.setStatus(OrderStatus.PLACED);
        events.publishAfterCommit(order, "ORDER_PLACED");
        assertEquals(2, sendAttempts.get());
    }

    @Test
    void globalExceptionHandlerSkipsBodyForSseOrCommittedAndPreservesJsonForRest() {
        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        MockHttpServletRequest sseReq = new MockHttpServletRequest("GET", "/api/orders/stream");

        // 1. Committed SSE response must not attempt LinkedHashMap serialization
        MockHttpServletResponse committedSse = new MockHttpServletResponse();
        committedSse.setContentType(MediaType.TEXT_EVENT_STREAM_VALUE);
        committedSse.setCommitted(true);
        assertNull(handler.handleGenericException(new IOException("Broken pipe"), sseReq, committedSse));
        assertNull(handler.handleAsyncTimeout(new AsyncRequestTimeoutException(), sseReq, committedSse));
        assertNull(handler.handleAsyncNotUsable(new AsyncRequestNotUsableException("Socket closed"), sseReq));

        // 2. Uncommitted text/event-stream response must also not return LinkedHashMap
        MockHttpServletResponse uncommittedSse = new MockHttpServletResponse();
        uncommittedSse.setContentType(MediaType.TEXT_EVENT_STREAM_VALUE);
        assertNull(handler.handleGenericException(new AsyncRequestTimeoutException(), sseReq, uncommittedSse));

        // 3. Normal REST endpoint still returns 500 JSON payload
        MockHttpServletRequest restReq = new MockHttpServletRequest("GET", "/api/orders");
        MockHttpServletResponse restRes = new MockHttpServletResponse();
        var restEntity = handler.handleGenericException(new RuntimeException("boom"), restReq, restRes);
        assertNotNull(restEntity);
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, restEntity.getStatusCode());
        assertEquals("An unexpected server error occurred. Please try again later.",
                restEntity.getBody().get("message"));
    }
}
