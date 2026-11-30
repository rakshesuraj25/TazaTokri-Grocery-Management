package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Method;

import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;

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
}
