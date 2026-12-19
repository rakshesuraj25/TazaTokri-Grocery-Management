package com.tazatokri.report;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One closed business day. The date is a unique column, not the id: with the date as id, saving a
 * second closing would overwrite the first instead of being refused.
 */
@Entity
@Table(name = "cash_closings")
@Getter
@Setter
@NoArgsConstructor
public class CashClosing {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "closing_date", nullable = false, unique = true, updatable = false)
    private LocalDate closingDate;

    @Column(name = "opening_cash", nullable = false, precision = 12, scale = 2)
    private BigDecimal openingCash;

    @Column(name = "shop_cash_sales", nullable = false, precision = 12, scale = 2)
    private BigDecimal shopCashSales;

    @Column(name = "cod_cash_settled", nullable = false, precision = 12, scale = 2)
    private BigDecimal codCashSettled;

    @Column(name = "cash_expenses", nullable = false, precision = 12, scale = 2)
    private BigDecimal cashExpenses;

    @Column(name = "expense_note", length = 200)
    private String expenseNote;

    @Column(name = "cash_refunds", nullable = false, precision = 12, scale = 2)
    private BigDecimal cashRefunds;

    @Column(name = "expected_cash", nullable = false, precision = 12, scale = 2)
    private BigDecimal expectedCash;

    @Column(name = "actual_cash_counted", nullable = false, precision = 12, scale = 2)
    private BigDecimal actualCashCounted;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal difference;

    @Column(length = 300)
    private String note;

    @Column(name = "closed_by", nullable = false, length = 100)
    private String closedBy;

    @Column(name = "closed_at", nullable = false)
    private LocalDateTime closedAt;
}
