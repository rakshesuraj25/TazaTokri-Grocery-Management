# API addresses

Written by `ApiDocumentRealMySqlTest`, so do not edit it by hand. The full document with every field is
[openapi.json](openapi.json).

**Who** comes from the code: the roles, "signed in" (any role) or "everyone" (no sign-in). A signed-in
customer still gets only their own things; the code behind the address checks that.

## account

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/account/delete` | signed in |
| POST | `/api/account/email/confirm` | signed in |
| POST | `/api/account/email/request-verification` | signed in |
| PUT | `/api/account/phone` | OWNER |
| POST | `/api/account/phone/confirm` | signed in |
| POST | `/api/account/phone/request-verification` | signed in |
| GET | `/api/account/phone/waiting` | signed in |
| DELETE | `/api/account/phone/waiting` | signed in |
| GET | `/api/account/profile` | signed in |
| PUT | `/api/account/profile` | signed in |

## ai assistant

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/ai/bill-photo/read` | OWNER, STAFF |
| POST | `/api/ai/bill-photo/{readId}/checked` | OWNER, STAFF |
| POST | `/api/ai/purchase-invoice/extract-text` | OWNER, STAFF |
| POST | `/api/ai/quick-sale/extract-text` | OWNER, STAFF |
| GET | `/api/ai/status` | OWNER, STAFF |

## assistant

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/assistant/ask` | signed in |
| GET | `/api/assistant/morning` | OWNER |
| GET | `/api/assistant/product-health` | OWNER |
| POST | `/api/assistant/product-health` | OWNER |
| GET | `/api/assistant/status` | signed in |

## auth

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/auth/change-password` | signed in |
| POST | `/api/auth/forgot-password` | everyone |
| POST | `/api/auth/login` | everyone |
| POST | `/api/auth/register` | OWNER |
| POST | `/api/auth/reset-password` | everyone |
| POST | `/api/auth/signup` | everyone |

## backup

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/backups` | OWNER |
| POST | `/api/backups` | OWNER |
| GET | `/api/backups/{backupId}/download` | OWNER |
| GET | `/api/backups/{backupId}/readiness` | OWNER |
| POST | `/api/backups/{backupId}/verify` | OWNER |

## basket

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/my/baskets` | signed in |
| POST | `/api/my/baskets` | signed in |
| GET | `/api/my/baskets/reminders` | signed in |
| PUT | `/api/my/baskets/{id}` | signed in |
| DELETE | `/api/my/baskets/{id}` | signed in |
| PUT | `/api/my/baskets/{id}/schedule` | signed in |
| DELETE | `/api/my/baskets/{id}/schedule` | signed in |
| POST | `/api/my/baskets/{id}/schedule/pause` | signed in |
| POST | `/api/my/baskets/{id}/schedule/resume` | signed in |

## bought together

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/public/vegetables/together` | everyone |
| GET | `/api/public/vegetables/trending` | everyone |
| GET | `/api/reports/bought-together` | OWNER |

## buy list

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/inventory/buy-list` | OWNER |

## cash closing

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/owner/cash-closing` | OWNER |
| POST | `/api/owner/cash-closing` | OWNER |
| GET | `/api/owner/cash-closing/history` | OWNER |

## category

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/categories` | OWNER, STAFF |
| POST | `/api/categories` | OWNER |

## chef

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/public/chef/{dish}` | everyone |
| GET | `/api/public/chef/{dish}/for-you` | everyone |

## client error

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/client-errors` | everyone |

## combo

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/public/combos` | everyone |
| GET | `/api/staff/combos` | OWNER, STAFF |
| POST | `/api/staff/combos` | OWNER, STAFF |
| POST | `/api/staff/combos/seed-defaults` | OWNER, STAFF |
| PUT | `/api/staff/combos/{id}` | OWNER, STAFF |
| PATCH | `/api/staff/combos/{id}/active` | OWNER, STAFF |
| PATCH | `/api/staff/combos/{id}/available` | OWNER, STAFF |

## complaint

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/customer/orders/{orderId}/complaint` | CUSTOMER |
| POST | `/api/customer/orders/{orderId}/complaint` | CUSTOMER |
| GET | `/api/customer/orders/{orderId}/complaint/photo` | CUSTOMER |
| GET | `/api/staff/complaints` | OWNER, STAFF |
| POST | `/api/staff/complaints/{id}/approve` | OWNER, STAFF |
| GET | `/api/staff/complaints/{id}/photo` | OWNER, STAFF |
| POST | `/api/staff/complaints/{id}/reject` | OWNER, STAFF |

## customer address

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/customer/addresses` | CUSTOMER |
| POST | `/api/customer/addresses` | CUSTOMER |
| PUT | `/api/customer/addresses/{id}` | CUSTOMER |
| DELETE | `/api/customer/addresses/{id}` | CUSTOMER |
| PUT | `/api/customer/addresses/{id}/default` | CUSTOMER |

## customer delivery otp

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/customer/orders/{orderId}/delivery-otp` | CUSTOMER |

## customer help

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/account/phone-check` | signed in |
| GET | `/api/owner/password-help` | OWNER |
| POST | `/api/owner/password-help/{id}/code` | OWNER |
| POST | `/api/owner/password-help/{id}/refuse` | OWNER |
| POST | `/api/staff/phone-checks` | OWNER, STAFF |

## customer list

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/customer/list-to-basket` | CUSTOMER, OWNER, STAFF |

## customer order

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/customer/orders` | CUSTOMER |
| POST | `/api/customer/orders` | CUSTOMER |
| GET | `/api/customer/orders/cash-limit` | CUSTOMER |
| GET | `/api/customer/orders/{id}` | CUSTOMER |
| POST | `/api/customer/orders/{id}/cancel` | CUSTOMER |
| PATCH | `/api/customer/orders/{id}/delivery-instructions` | CUSTOMER |
| GET | `/api/customer/orders/{id}/history` | CUSTOMER |

## customer payment

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/customer/orders/{orderId}/payment` | CUSTOMER |
| POST | `/api/customer/orders/{orderId}/payment/check` | CUSTOMER |
| POST | `/api/customer/orders/{orderId}/payment/fail` | CUSTOMER |
| POST | `/api/customer/orders/{orderId}/payment/verify` | CUSTOMER |

## day summary

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/reports/day-summary` | OWNER |

## delivery

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/delivery/orders` | DELIVERY |
| POST | `/api/delivery/orders/{id}/deliver` | DELIVERY |
| POST | `/api/delivery/orders/{id}/fail` | DELIVERY |
| POST | `/api/delivery/orders/{id}/otp/issue` | DELIVERY, OWNER, STAFF |
| POST | `/api/delivery/orders/{id}/otp/manual-override` | OWNER, STAFF |
| POST | `/api/delivery/orders/{id}/otp/verify` | DELIVERY, OWNER, STAFF |
| POST | `/api/delivery/orders/{id}/proof` | DELIVERY, OWNER, STAFF |
| POST | `/api/delivery/orders/{id}/start` | DELIVERY |

## delivery admin

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/delivery/admin/board` | OWNER, STAFF |
| GET | `/api/delivery/people` | OWNER, STAFF |
| POST | `/api/orders/{id}/assign` | OWNER, STAFF |
| GET | `/api/orders/{id}/deliveries` | OWNER, STAFF |
| GET | `/api/orders/{id}/delivery-audit` | OWNER, STAFF |
| GET | `/api/orders/{id}/delivery-evidence` | CUSTOMER, DELIVERY, OWNER, STAFF |
| GET | `/api/orders/{id}/delivery-evidence/{evidenceId}/photo` | CUSTOMER, DELIVERY, OWNER, STAFF |
| POST | `/api/orders/{id}/return-to-store` | OWNER, STAFF |
| POST | `/api/orders/{id}/unassign` | OWNER, STAFF |

## dish photo

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/owner/dishes/{dish}/photo` | OWNER |
| DELETE | `/api/owner/dishes/{dish}/photo` | OWNER |
| GET | `/api/public/dish-photos` | everyone |
| GET | `/api/public/dishes/{dish}/photo` | everyone |

## inventory

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/inventory/adjustments` | OWNER |
| GET | `/api/inventory/stock/{vegetableId}` | OWNER, STAFF |
| GET | `/api/inventory/stock/{vegetableId}/movements` | OWNER, STAFF |
| POST | `/api/inventory/wastage` | OWNER, STAFF |

## inventory insights

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/inventory/insights` | OWNER |
| GET | `/api/inventory/insights/{vegetableId}` | OWNER |

## loyalty

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/loyalty/settings` | signed in |
| GET | `/api/my/loyalty` | signed in |
| GET | `/api/owner/loyalty/settings` | OWNER |
| PUT | `/api/owner/loyalty/settings` | OWNER |

## mandi price

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/mandi/prices/compare` | OWNER |
| POST | `/api/mandi/prices/import` | OWNER |

## missed sales

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/reports/missed-sales` | OWNER |

## notification

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/my/notifications/preferences` | signed in |
| PUT | `/api/my/notifications/preferences` | signed in |
| GET | `/api/my/orders/{orderId}/whatsapp-share` | signed in |
| GET | `/api/orders/{orderId}/notifications` | OWNER, STAFF |
| POST | `/api/orders/{orderId}/notifications/{eventType}` | DELIVERY, OWNER, STAFF |
| GET | `/api/owner/notifications/logs` | OWNER |
| POST | `/api/owner/notifications/logs/{logId}/retry` | OWNER |
| GET | `/api/owner/notifications/status` | OWNER |

## operational health

| Method | Address | Who |
| --- | --- | --- |
| GET | `/actuator/health` | everyone |
| GET | `/actuator/health/liveness` | everyone |
| GET | `/actuator/health/readiness` | everyone |
| GET | `/api/ops/health` | OWNER, STAFF |

## order events

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/customer/orders/stream` | CUSTOMER |
| GET | `/api/orders/stream` | DELIVERY, OWNER, STAFF |

## payment

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/payments/cash-pending` | OWNER |
| GET | `/api/payments/orders/{orderId}` | OWNER, STAFF |
| POST | `/api/payments/settle` | OWNER |

## ping

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/me` | signed in |
| GET | `/api/ping` | everyone |

## price effect

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/pricing/effect` | OWNER |

## price suggestion

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/pricing/daily` | OWNER |
| POST | `/api/pricing/daily/ai` | OWNER |
| POST | `/api/pricing/daily/apply` | OWNER |
| POST | `/api/pricing/daily/market` | OWNER |
| PUT | `/api/pricing/daily/settings` | OWNER |

## pricing

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/pricing/current` | OWNER, STAFF |
| PUT | `/api/pricing/vegetables/{id}` | OWNER, STAFF |
| POST | `/api/pricing/vegetables/{id}/apply-suggestion` | OWNER |
| GET | `/api/pricing/vegetables/{id}/history` | OWNER, STAFF |
| POST | `/api/pricing/vegetables/{id}/markdown` | OWNER, STAFF |
| GET | `/api/pricing/vegetables/{id}/suggestion` | OWNER |

## profile photo

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/account/photo` | signed in |
| POST | `/api/account/photo` | signed in |
| GET | `/api/owner/team/{id}/photo` | OWNER |

## public catalog

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/public/vegetables` | everyone |

## purchase

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/purchases` | OWNER |
| POST | `/api/purchases` | OWNER, STAFF |
| GET | `/api/purchases/{id}` | OWNER |
| POST | `/api/purchases/{id}/cancel` | OWNER |

## push

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/push/key` | signed in |
| POST | `/api/push/subscribe` | signed in |
| POST | `/api/push/test` | signed in |
| POST | `/api/push/unsubscribe` | signed in |

## question check

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/assistant/question-check` | OWNER |
| POST | `/api/assistant/question-check/{id}` | OWNER |

## razorpay webhook

| Method | Address | Who |
| --- | --- | --- |
| POST | `/api/payments/razorpay/webhook` | everyone |

## refund

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/payments/refunds/failed` | OWNER |
| POST | `/api/payments/refunds/process` | OWNER |
| POST | `/api/payments/refunds/{id}/retry` | OWNER |

## report

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/reports/analytics` | OWNER |
| GET | `/api/reports/daily` | OWNER |
| GET | `/api/reports/intelligence` | OWNER, STAFF |
| GET | `/api/reports/overview` | OWNER |
| GET | `/api/reports/wastage` | OWNER, STAFF |

## retention promo

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/owner/promos` | OWNER |
| POST | `/api/owner/promos` | OWNER |
| PUT | `/api/owner/promos/{id}` | OWNER |
| PATCH | `/api/owner/promos/{id}/status` | OWNER |
| GET | `/api/owner/retention/insights` | OWNER |
| GET | `/api/owner/retention/quiet-regulars` | OWNER |
| GET | `/api/promos/validate` | signed in |

## rider day

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/delivery/my-day` | DELIVERY |

## rider operations

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/delivery/riders/summary` | OWNER, STAFF |
| GET | `/api/delivery/riders/{id}/history` | OWNER, STAFF |

## sale

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/sales` | OWNER, STAFF |
| POST | `/api/sales` | OWNER, STAFF |
| POST | `/api/sales/offline` | OWNER, STAFF |
| GET | `/api/sales/{id}` | OWNER, STAFF |
| POST | `/api/sales/{id}/cancel` | OWNER |

## seen price

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/pricing/seen` | OWNER |
| POST | `/api/pricing/seen` | OWNER |

## setting history

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/owner/setting-changes` | OWNER |

## shop contact

| Method | Address | Who |
| --- | --- | --- |
| PUT | `/api/owner/shop-contact` | OWNER |
| GET | `/api/public/shop-contact` | everyone |

## shop rules

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/owner/shop-rules` | OWNER |
| PUT | `/api/owner/shop-rules` | OWNER |

## staff catalog

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/staff/catalog` | OWNER, STAFF |

## staff order

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/orders` | OWNER, STAFF |
| GET | `/api/orders/tokens` | OWNER, STAFF |
| GET | `/api/orders/{id}` | OWNER, STAFF |
| POST | `/api/orders/{id}/cancel` | OWNER, STAFF |
| POST | `/api/orders/{id}/confirm` | OWNER, STAFF |
| GET | `/api/orders/{id}/history` | OWNER, STAFF |
| POST | `/api/orders/{id}/items/{missingId}/replacement` | OWNER, STAFF |
| DELETE | `/api/orders/{id}/items/{missingId}/replacement` | OWNER, STAFF |
| POST | `/api/orders/{id}/pack` | OWNER, STAFF |

## stock count

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/owner/stock-count/waiting` | OWNER |
| POST | `/api/owner/stock-count/{id}/accept` | OWNER |
| POST | `/api/owner/stock-count/{id}/reject` | OWNER |
| GET | `/api/staff/stock-count` | OWNER, STAFF |
| POST | `/api/staff/stock-count` | OWNER, STAFF |

## store settings

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/owner/settings` | OWNER |
| PUT | `/api/owner/settings` | OWNER |
| PUT | `/api/owner/settings/delivery-hours` | OWNER |
| GET | `/api/public/store-settings` | everyone |

## supplier

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/suppliers` | OWNER, STAFF |
| POST | `/api/suppliers` | OWNER |
| GET | `/api/suppliers/dashboard` | OWNER |
| GET | `/api/suppliers/rate-comparison` | OWNER |
| GET | `/api/suppliers/{id}` | OWNER |
| PUT | `/api/suppliers/{id}` | OWNER |
| GET | `/api/suppliers/{id}/payments` | OWNER |
| POST | `/api/suppliers/{id}/payments` | OWNER |
| PATCH | `/api/suppliers/{id}/status` | OWNER |

## team

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/owner/team` | OWNER |
| PUT | `/api/owner/team/{id}` | OWNER |
| PUT | `/api/owner/team/{id}/login` | OWNER |

## vegetable

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/vegetables` | OWNER, STAFF |
| POST | `/api/vegetables` | OWNER, STAFF |
| POST | `/api/vegetables/seed-catalog` | OWNER, STAFF |
| GET | `/api/vegetables/{id}` | OWNER, STAFF |
| PUT | `/api/vegetables/{id}` | OWNER, STAFF |
| PATCH | `/api/vegetables/{id}/active` | OWNER |
| PATCH | `/api/vegetables/{id}/availability` | OWNER, STAFF |

## vegetable photo

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/public/vegetables/{id}/photo` | everyone |
| POST | `/api/vegetables/{id}/photo` | OWNER, STAFF |
| DELETE | `/api/vegetables/{id}/photo` | OWNER, STAFF |

## waiting work

| Method | Address | Who |
| --- | --- | --- |
| GET | `/api/staff/waiting` | OWNER, STAFF |
