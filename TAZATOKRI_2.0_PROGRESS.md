# TazaTokri 2.0 — Master Progress Tracker

**Repository:** `C:\Taza_Tokri`
**Branch:** `qa-tidb`
**Stack:** React 19 + TypeScript + Tailwind/Radix | Java 21 + Spring Boot 4.1.2 + Spring Data JPA + Flyway | MySQL 8.4 / TiDB | Spring Security + JWT

---

## Phase 0 — Project Inspection and Baseline

- **Phase Name:** Phase 0 — Project Inspection and Baseline
- **Step Number:** 0
- **Task Status:** `COMPLETED`
- **Completed Functionality (Baseline):**
  - **Authentication & RBAC:** JWT auth + `@EnableMethodSecurity` (`OWNER`, `STAFF`, `DELIVERY`, `CUSTOMER`) in `SecurityConfig.java`, `AuthController`, `AuthService`, `AccountSecurityService`.
  - **Catalog & Pricing:** Vegetables, categories, unit variants, daily pricing, margin suggestions, chalkboard board.
  - **Orders & Checkout:** `CustomerOrder`, `OrderItem`, `OrderService.place` (exact-weight + ₹150 min / ₹30 fee / ₹300 free delivery / 18:00 IST cutoff), `OrderFlowService` (confirm, pack, cancel).
  - **Payments:** `CustomerPaymentController`, `PaymentService`, `RazorpayWebhookController`, COD settlement, refunds.
  - **Inventory & Purchases:** Append-only `stock_movements`, TiDB-compatible native `FOR UPDATE` locks, suppliers, purchases (two-phase filtered pagination), supplier payments.
  - **Delivery & Notifications:** `DeliveryController`, `DeliveryAdminController`, `RiderOperationsController`, `NotificationController` (manual `wa.me` fallback; WhatsApp Cloud API disabled).
  - **Database Migrations:** `V1__baseline.sql` through `V9__backup_records.sql`.
  - **Baseline Test & Build Commands:**
    - Backend offline suite: `.\mvnw.cmd -o -B "-Daether.syncContext.named.factory=noop" test "-Dtest=!Phase6a2RealMySQLIntegrationTest,!Phase6a3BackupRestoreTest,!Phase6a3RealSpringIntegrationTest"` (`98/98` passing).
    - Frontend suite: `npm run typecheck; npm run lint; npm test -- --run; npm run build` (`46/46` files, `168/168` tests passing).
- **Incomplete / Target 2.0 Gaps Identified:**
  - **Phase 1A:** No Daily Order Token System exists (`orders` lacks `token_date`, `branch_code`, `token_number`, `daily_token`, and atomic `daily_order_counters`).
  - **Phase 1B:** Order/Payment/Delivery status separation & transition guards need Phase 1B hardening.
  - **Phase 1C–1E, 2–7:** Scheduled per Master Development Plan.
- **Files Created:** `TAZATOKRI_2.0_PROGRESS.md`
- **Files Modified:** None in Phase 0.
- **Database Changes:** None in Phase 0.
- **Known Issues:**
  - Port-3307 MySQL integration suites (`Phase6a2RealMySQLIntegrationTest`, `Phase6a3BackupRestoreTest`, `Phase6a3RealSpringIntegrationTest`) require a local MySQL 8.4 container on `localhost:3307` (verified via GitHub Actions CI, unavailable in sandbox).
  - Live Render QA / TiDB QA verification requires deployment after changes.
- **Next Recommended Step:** Proceed with **Phase 1A — Daily Order Token System**.

---

## Phase 1A — Daily Order Token System

- **Phase Name:** Phase 1 — Core Business Foundation
- **Step Number:** 1A
- **Task Status:** `VERIFICATION_REQUIRED` *(implementation + 25/25 unit/concurrency tests passed; live MySQL 8.4 / TiDB Flyway V10 execution pending)*
- **Completed Functionality:**
  - Flyway migration `V10__daily_order_tokens.sql` (`daily_order_counters` table + `orders.token_date`, `branch_code`, `token_number`, `daily_token`, `uk_orders_daily_token`, `idx_orders_token_lookup`).
  - Atomic `Asia/Kolkata` daily counter allocation (`DailyOrderCounter`, `DailyOrderCounterRepository` with native `INSERT IGNORE` + `SELECT ... FOR UPDATE`, `DailyOrderTokenService`).
  - Integrated into `OrderService.place()` inside the same `@Transactional` boundary; internal `order.id` preserved separately from `dailyToken` (`001`, `002`, ...).
  - Exposed `tokenDate`, `tokenNumber`, `dailyToken` on `OrderResponse` (with backward-compatible constructors).
  - Added token search (`GET /api/orders?date=...&status=...&token=...`) and token history (`GET /api/orders/tokens?from=...&to=...`) in `StaffOrderController` / `OrderFlowService` / `CustomerOrderRepository`.
- **Partially Completed Functionality:**
  - Live MySQL 8.4 / TiDB execution of `V10__daily_order_tokens.sql` and live `INSERT IGNORE` + `FOR UPDATE` counter locking (no local MySQL/TiDB in sandbox).
- **CI & Live Verification Plan (Ready in `.github/workflows/ci.yml` + `Phase6a3RealSpringIntegrationTest`):**
  - `.github/workflows/ci.yml` (`backend` job) provisions `mysql:8.4` on `localhost:3307` and runs `./mvnw test` without duplicating workflows.
  - `Phase6a3RealSpringIntegrationTest.initializeSchema` now asserts Flyway schema version `>= 10` (`V10__daily_order_tokens.sql`).
  - `Phase6a3RealSpringIntegrationTest.test04_verifyRealMySQLDailyOrderTokenLifecycleAndConcurrency` verifies on real MySQL 8.4: `V10` schema/constraints, sequential allocation, 6-thread concurrent allocation without duplicates, `@Transactional` rollback of `daily_order_counters`, cancelled token non-reuse, and restart durability.
- **Remaining Work (Outstanding Tasks Before Marking Phase 1A `COMPLETED`):**
  1. Push `qa-tidb` (after approval) and confirm GitHub Actions CI passes `Phase6a2RealMySQLIntegrationTest` and `Phase6a3RealSpringIntegrationTest` (`test04`) on `mysql:8.4`.
  2. Deploy `qa-tidb` to Render QA and verify `V10__daily_order_tokens.sql` + live token allocation against TiDB QA (`tazatokri_cloud_qa`).
  3. Keep **Phase 1B — Order Lifecycle** (`IN_PROGRESS` / `VERIFICATION_REQUIRED` for live DB) tracked below.

---

## Phase 1B — Order Lifecycle Management

- **Phase Name:** Phase 1 — Core Business Foundation
- **Step Number:** 1B
- **Task Status:** `VERIFICATION_REQUIRED` *(implementation + 105/105 backend unit/regression tests passed; frontend validation running/verifying; live MySQL 8.4 / TiDB Flyway V11 execution pending)*
- **Completed Functionality:**
  - **Independent Status Dimensions:** Added `OrderPaymentStatus` (`PENDING`, `SUCCESS`, `FAILED`, `CANCELLED`, `REFUNDED`) and `OrderDeliveryStatus` (`PENDING`, `ASSIGNED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `FAILED`, `RETURNED_TO_SHOP`) to `CustomerOrder` and `OrderResponse` alongside `OrderStatus` (`PENDING_PAYMENT`, `PLACED`, `CONFIRMED`, `PACKED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`).
  - **Controlled Transitions & Audit Trail:** Created `OrderStatusHistory`, `OrderStatusHistoryRepository`, and `OrderLifecycleAuditService` (`OrderTransitionRules`) validating controlled transitions (`409 Conflict` on invalid transitions) and recording immutable `ORDER`, `PAYMENT`, and `DELIVERY` history with `orderId`, `dailyToken`, `previousStatus`, `newStatus`, actor details, reason, and `Asia/Kolkata` timestamp.
  - **Service & Controller Integration:** Wired `OrderService`, `OrderFlowService` (`confirm`, `pack`, `cancel`), `OnlinePaymentService` (`applyPaid`, `applyFailed`), `PaymentService` (`collectOnDelivery`), `RefundService` (`refundOne`), and `DeliveryService` (`assign`, `unassign`, `start`, `deliver`, `fail`, `returnToStore`). Added `GET /api/orders/{id}/history` (`OWNER`/`STAFF`) and `GET /api/customer/orders/{id}/history` (`CUSTOMER` ownership-enforced).
  - **Concurrency & Duplicate Prevention:** Preserved pessimistic row locking (`findByIdForUpdate`) across order/payment/delivery transitions; prevented duplicate confirmation, duplicate delivery completion, duplicate cancellation, duplicate stock release, and duplicate refunds; preserved `dailyToken` after cancellation.
  - **Frontend Integration:** Updated `orders/types.ts`, `orders/api.ts`, `StaffOrderCard.tsx` (daily token badge, independent Order/Pay/Delivery badges, OWNER-gated cancel on `PACKED` orders), and `CustomerOrderDetailPage.tsx` (daily token badge + independent Order/Pay/Delivery badges).
- **Partially Completed Functionality:**
  - Live MySQL 8.4 / TiDB execution of `V11__order_lifecycle_and_audit.sql` (and `test05_verifyRealMySQLOrderLifecycleV11AndAuditRollback` added to `Phase6a3RealSpringIntegrationTest.java` for CI `mysql:8.4`).
- **Remaining Work:**
  - Run GitHub Actions CI (`mysql:8.4`) and deploy to Render QA (`tazatokri_cloud_qa`) to verify `V10` and `V11` migrations live.
  - Keep **Phase 1C — Admin Personal Phone Update** as `NOT_STARTED` until Phase 1B live verification completes.
- **Files Created:**
  - `backend/src/main/resources/db/migration/V11__order_lifecycle_and_audit.sql`
  - `backend/src/main/java/com/tazatokri/order/OrderPaymentStatus.java`
  - `backend/src/main/java/com/tazatokri/order/OrderDeliveryStatus.java`
  - `backend/src/main/java/com/tazatokri/order/OrderStatusHistory.java`
  - `backend/src/main/java/com/tazatokri/order/OrderStatusHistoryRepository.java`
  - `backend/src/main/java/com/tazatokri/order/OrderLifecycleAuditService.java`
  - `backend/src/test/java/com/tazatokri/OrderLifecyclePhase1BTests.java`
- **Files Modified:**
  - `backend/src/main/java/com/tazatokri/order/CustomerOrder.java`
  - `backend/src/main/java/com/tazatokri/order/OrderResponse.java`
  - `backend/src/main/java/com/tazatokri/order/OrderService.java`
  - `backend/src/main/java/com/tazatokri/order/OrderFlowService.java`
  - `backend/src/main/java/com/tazatokri/order/StaffOrderController.java`
  - `backend/src/main/java/com/tazatokri/order/CustomerOrderController.java`
  - `backend/src/main/java/com/tazatokri/payment/OnlinePaymentService.java`
  - `backend/src/main/java/com/tazatokri/payment/PaymentService.java`
  - `backend/src/main/java/com/tazatokri/payment/RefundService.java`
  - `backend/src/main/java/com/tazatokri/delivery/DeliveryService.java`
  - `frontend/src/features/orders/types.ts`
  - `frontend/src/features/orders/api.ts`
  - `frontend/src/features/orders/components/StaffOrderCard.tsx`
  - `frontend/src/features/orders/pages/CustomerOrderDetailPage.tsx`
- **Database Changes:** `V11__order_lifecycle_and_audit.sql` (`orders.payment_status`, `orders.delivery_status`, `order_status_history` table + `idx_order_history_order`).
- **Tests Executed:** `.\mvnw.cmd -o -B "-Daether.syncContext.named.factory=noop" test "-Dtest=!Phase6a2RealMySQLIntegrationTest,!Phase6a3BackupRestoreTest,!Phase6a3RealSpringIntegrationTest"`
- **Tests Passed:** `105/105` (including `OrderLifecyclePhase1BTests` 4/4, `DailyOrderTokenTests` 3/3, `OrderCutoffTests` 6/6, `OrderLifecycleQaStage4Tests` 2/2, `TazatokriBackendApplicationTests` 14/14).
- **Tests Failed:** `0`
- **Known Issues:** Port-3307 MySQL integration suites and live TiDB verification remain unrun in this sandbox.
- **External Configuration Required:** None.
- **Deployment Requirements:** Flyway `V10` and `V11` execute automatically on startup.
- **Next Recommended Step:** Review Phase 1B, verify CI/Render QA, and approve **Phase 1C — Admin Personal Phone Update**.
- **Files Created:**
  - `backend/src/main/resources/db/migration/V10__daily_order_tokens.sql`
  - `backend/src/main/java/com/tazatokri/order/DailyOrderCounter.java`
  - `backend/src/main/java/com/tazatokri/order/DailyOrderCounterRepository.java`
  - `backend/src/main/java/com/tazatokri/order/DailyOrderTokenService.java`
  - `backend/src/test/java/com/tazatokri/DailyOrderTokenTests.java`
- **Files Modified:**
  - `backend/src/main/java/com/tazatokri/order/CustomerOrder.java`
  - `backend/src/main/java/com/tazatokri/order/CustomerOrderRepository.java`
  - `backend/src/main/java/com/tazatokri/order/OrderResponse.java`
  - `backend/src/main/java/com/tazatokri/order/OrderService.java`
  - `backend/src/main/java/com/tazatokri/order/OrderFlowService.java`
  - `backend/src/main/java/com/tazatokri/order/StaffOrderController.java`
- **Database Changes:** Added `daily_order_counters` and `orders` token columns + unique constraint `uk_orders_daily_token(token_date, branch_code, token_number)` in `V10__daily_order_tokens.sql`.
- **Tests Executed:** `.\mvnw.cmd -o -B "-Daether.syncContext.named.factory=noop" test "-Dtest=DailyOrderTokenTests,OrderCutoffTests,OrderLifecycleQaStage4Tests,TazatokriBackendApplicationTests"`
- **Tests Passed:** `25/25` (`DailyOrderTokenTests` 3/3, `OrderCutoffTests` 6/6, `OrderLifecycleQaStage4Tests` 2/2, `TazatokriBackendApplicationTests` 14/14).
- **Tests Failed:** `0`
- **Live DB Verification Attempt (2026-11-28):**
  - `V10__daily_order_tokens.sql` DDL statically verified (single-action `ALTER TABLE`s, nullable `token_date`/`token_number`/`daily_token` for existing orders, `uk_orders_daily_token`, `idx_orders_token_lookup`).
  - Live MySQL 8.4 (`127.0.0.1:3307`) `TcpTestSucceeded: False`; Docker daemon not running (`//./pipe/docker_engine` not found); TiDB QA (`tazatokri_cloud_qa`) unreachable in sandbox.
  - Phase 1A remains `VERIFICATION_REQUIRED` until `V10__daily_order_tokens.sql` and live `INSERT IGNORE` + `FOR UPDATE` concurrency tests are executed against real MySQL 8.4 (CI) and TiDB QA.
- **Known Issues:** Port-3307 MySQL integration suites and live TiDB verification could not run in this sandbox due to missing MySQL/Docker/TiDB access.
- **External Configuration Required:** None.
- **Deployment Requirements:** Flyway `V10__daily_order_tokens.sql` will execute automatically on Render QA startup against `tazatokri_cloud_qa`.
- **Next Recommended Step:** Review Phase 1A changes, run CI / MySQL verification if desired, and approve **Phase 1B — Order Lifecycle**.
