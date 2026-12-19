package com.tazatokri;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.tazatokri.catalog.UnitType;
import com.tazatokri.catalog.Vegetable;
import com.tazatokri.order.CustomerOrder;
import com.tazatokri.order.OrderItem;
import com.tazatokri.order.OrderPaymentMethod;
import com.tazatokri.order.OrderResponse;
import com.tazatokri.order.OrderStatus;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Staff pack orders by reading these quantities, so each item must say what unit it is in. */
class OrderResponseUnitTests {

    @Test
    void everyItemCarriesItsVegetablesBaseUnit() {
        CustomerOrder order = new CustomerOrder();
        order.setId(1L);
        order.setStatus(OrderStatus.PLACED);
        order.setPaymentMethod(OrderPaymentMethod.COD);
        order.setDeliveryDate(LocalDate.of(2026, 12, 18));
        order.setSubtotal(new BigDecimal("100.00"));
        order.setDeliveryFee(BigDecimal.ZERO);
        order.setEstimatedTotal(new BigDecimal("100.00"));
        order.getItems().add(item(order, 1L, "Tomato", UnitType.KG, "1.500"));
        order.getItems().add(item(order, 2L, "Lemon", UnitType.PIECE, "6"));
        order.getItems().add(item(order, 3L, "Coriander", UnitType.BUNCH, "2"));

        List<OrderResponse.Item> items = OrderResponse.from(order, true).items();

        assertEquals(UnitType.KG, items.get(0).baseUnit());
        assertEquals(UnitType.PIECE, items.get(1).baseUnit());
        assertEquals(UnitType.BUNCH, items.get(2).baseUnit());
    }

    private static OrderItem item(CustomerOrder order, long vegId, String name, UnitType unit, String qty) {
        Vegetable v = new Vegetable();
        setId(v, vegId);
        v.setNameEn(name);
        v.setBaseUnit(unit);
        OrderItem i = new OrderItem();
        i.setOrder(order);
        i.setVegetable(v);
        i.setQuantity(new BigDecimal(qty));
        i.setUnitPrice(new BigDecimal("10.00"));
        i.setEstimatedLineTotal(new BigDecimal("10.00"));
        return i;
    }

    private static void setId(Vegetable v, long id) {
        try {
            var f = Vegetable.class.getDeclaredField("id");
            f.setAccessible(true);
            f.set(v, id);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }
}
