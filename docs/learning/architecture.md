# How TazaTokri is built

Checked against the code on 29 December 2026. Setup is in the main [README](../../README.md), the rules are in
[RULES.md](../RULES.md) and every address of the server is in [ENDPOINTS.md](../api/ENDPOINTS.md).

## 1. The problem

Vegetables are hard to sell well: they spoil, their price changes every day, they are sold by weight, and the same tomatoes
are sold at the counter and online. A notebook can note each of these, but it cannot keep them in agreement.

**So the main job of TazaTokri is one correct record of stock, orders and money, while several people work at once.**

## 2. What the app must do

| Who | Needs | Area of the website |
| --- | --- | --- |
| Customer | See today's vegetables, order, pay, follow the order | `/shop` |
| Staff | Bill at the counter, pack orders, add stock | `/staff` |
| Owner | All of that, and prices, reports, cash, users, settings | `/staff` |
| Rider | See own deliveries, collect cash, confirm with the customer's code | `/delivery` |
| Everyone in the shop | Read today's prices on a TV, without login | `/display/prices` |

**How well it must do it** (non-functional requirements):

| Requirement | How we meet it |
| --- | --- |
| Money and stock are always right | Transactions, row locks, `BigDecimal`, tests on a real database |
| Usable by everybody | English, Marathi and Hindi; made for phones first |
| Safe | Login tokens, roles, limits on repeated tries, no customer data to the AI assistant |
| Works on a bad connection | Counter bills are kept on the phone and sent later |
| Cheap to run | Free plans, one backend, one database |

## 3. The big picture

```mermaid
flowchart TB
  U["Phones, counter PC, shop TV"]
  W["Website: React and TypeScript<br/>on Cloudflare Pages"]
  S["Server: Java 21 and Spring Boot<br/>on Render, in Docker"]
  D[("Database: TiDB Cloud<br/>speaks MySQL")]
  R["Razorpay<br/>online payment"]
  G["Google Gemini<br/>AI"]
  P["Push services<br/>phone alerts"]
  H["GitHub<br/>code, checks, nightly backup"]

  U -->|"opens"| W
  W -->|"JSON over HTTPS, with login token"| S
  S -->|"SQL"| D
  S --> R
  S --> G
  S --> P
  R -->|"tells us: paid"| S
  H -->|"release branch"| W
  H -->|"release branch"| S
```

**The website shows, the server decides, the database remembers.** Anyone can change a website in their own browser, so the
server checks every request again.

## 4. Why each technology

| Part | We use | Why | Other choice |
| --- | --- | --- | --- |
| Server language | Java 21 | Finds many mistakes before the app runs; widely used | Node.js, Python |
| Server framework | Spring Boot 4 | Web, security and database access fit together | Quarkus, Express |
| Database access | JPA with Hibernate, own SQL where needed | Little code for simple questions, full control for hard ones | jOOQ, plain JDBC |
| Database | TiDB Cloud (live), MySQL 8.4 (PC and tests) | Orders, bills and stock belong together, so tables with relations fit | PostgreSQL |
| Table changes | Flyway | Every change is a numbered file, the same everywhere | Changing tables by hand |
| Website | React 19 and TypeScript | Small reusable pieces, and types catch mistakes | Angular, Vue |
| Data from the server | TanStack Query | Loading, errors, repeating and refreshing in one place | `useEffect` and `fetch` |
| Cart and login | Zustand | Tiny, and the cart survives a refresh | Redux |
| Forms | React Hook Form and Zod | Quick forms with clear checks | Own code |
| Look | Tailwind CSS 4 | One set of colours and sizes | CSS files per page |
| Languages | i18next | All texts in three files | Own code |
| Payment | Razorpay | UPI and cards in India | Stripe |
| AI | Google Gemini | Good Marathi and Hindi, and a free plan | OpenAI, own model |

## 5. Inside: from screen to table

```mermaid
flowchart LR
  subgraph Website
    direction TB
    Page["Page<br/>CheckoutPage.tsx"] --> Hook["Hook<br/>hooks.ts"]
    Hook --> Api["API file<br/>api.ts"]
    Api --> Client["Shared client<br/>lib/api.ts"]
  end
  subgraph Server
    direction TB
    Filter["Security<br/>JwtAuthFilter"] --> Ctrl["Controller<br/>CustomerOrderController"]
    Ctrl --> Svc["Service<br/>OrderService"]
    Svc --> Repo["Repository<br/>CustomerOrderRepository"]
  end
  DB[("Tables<br/>orders, order_items")]
  Website -->|"POST /api/customer/orders"| Server
  Server -->|"SQL"| DB
```

| Layer | Its one job | Must not |
| --- | --- | --- |
| Page | Show things and collect input | Decide prices or rights |
| Hook and API file | Fetch, send, refresh | Hold business rules |
| Security | Who are you, what is your role | Know about vegetables |
| Controller | Take the request, check its form, call one service | Work things out |
| Service | The shop's rules, inside a transaction | Know about HTTP |
| Repository | Read and save | Decide anything |

Both sides use **one folder per business area**: `backend/.../order/` and `frontend/src/features/orders/` belong together. Find
the area first, then the file.

## 6. Placing an order, step by step

Cash on delivery. The code is `place()` in
[OrderService.java](../../backend/src/main/java/com/tazatokri/order/OrderService.java).

```mermaid
sequenceDiagram
  actor C as Customer
  participant W as Website
  participant S as OrderService
  participant I as InventoryService
  participant D as Database

  C->>W: taps Place order
  W->>S: what, how many, address, cart key (no prices)
  Note over S,D: one transaction starts
  S->>D: was this cart key used before?
  alt same customer, same key
    S-->>W: the order that already exists
  else new order
    S->>D: address, vegetables, today's prices
    S->>S: total, minimum order, delivery fee, offers
    S->>D: save the order and its items
    loop each vegetable, lowest number first
      S->>I: take this amount
      I->>D: lock the vegetable
      I->>D: add up its stock
      I->>D: write one movement (minus)
    end
    Note over S,D: all is saved, or nothing is
    S-->>W: order number and total
  end
  W-->>C: Order placed
```

Four ideas are hidden in here, and each gets its own lesson: the **transaction**, the **lock**, the **cart key**
(idempotency) and **"no prices from the website"**. Taking the vegetables always in the same order also stops two orders from
waiting for each other for ever (a deadlock).

## 7. The life of an order

Only these steps are allowed. The list is in
[OrderLifecycleAuditService.java](../../backend/src/main/java/com/tazatokri/order/OrderLifecycleAuditService.java); anything
else is refused.

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT: online payment
  [*] --> PLACED: cash on delivery
  PENDING_PAYMENT --> PLACED: paid
  PENDING_PAYMENT --> CANCELLED: not paid, or cancelled
  PLACED --> CONFIRMED: staff accept
  CONFIRMED --> PACKED: weighed, final bill
  PACKED --> OUT_FOR_DELIVERY: rider starts
  OUT_FOR_DELIVERY --> DELIVERED: customer's code
  OUT_FOR_DELIVERY --> PACKED: nobody home, or another rider
  PLACED --> CANCELLED
  CONFIRMED --> CANCELLED
  PACKED --> CANCELLED: shop only
  DELIVERED --> [*]
  CANCELLED --> [*]
```

Stock goes down when the order is made, also while an online payment is still open. Cancelling brings it back.

## 8. The main tables

These are 16 of the 58 tables, the ones that carry the shop. The full list is in
[the migrations](../../backend/src/main/resources/db/migration/).

**People and orders**

```mermaid
erDiagram
  users ||--o{ user_roles : has
  users ||--o{ addresses : saves
  users ||--o{ orders : places
  orders ||--|{ order_items : contains
  orders ||--o{ payments : "paid by"
  orders ||--o{ order_status_history : remembers

  orders {
    bigint id PK
    varchar client_ref UK "cart key"
    bigint customer_id
    varchar status
    decimal estimated_total
    decimal final_total "after packing"
  }
  order_items {
    bigint order_id FK
    bigint vegetable_id FK
    decimal quantity
    decimal unit_price "price on that day"
  }
```

**Vegetables, stock, counter and purchases**

```mermaid
erDiagram
  categories ||--o{ vegetables : groups
  vegetables ||--o{ vegetable_prices : "priced by"
  vegetables ||--o{ stock_movements : "moved by"
  vegetables ||--o{ order_items : "sold online in"
  vegetables ||--o{ sale_items : "sold at the counter in"
  vegetables ||--o{ purchase_items : "bought in"
  sales ||--|{ sale_items : contains
  purchases ||--|{ purchase_items : contains
  suppliers ||--o{ purchases : delivers

  stock_movements {
    bigint vegetable_id FK
    varchar type "PURCHASE, WASTAGE, ..."
    decimal quantity "plus or minus"
    bigint reference_id "which bill or order"
  }
  vegetable_prices {
    bigint vegetable_id FK
    decimal price_per_unit
    datetime created_at
  }
```

Three things to notice:

1. **Stock is not a column.** It is the sum of `stock_movements`, like a bank statement.
2. **A new price is a new row.** The old one stays, so we can look back.
3. **`order_items` keeps its own price.** Tomorrow's price must not change yesterday's bill.

Some links, such as `orders.customer_id`, are kept by the code and not by a foreign key in the database. Lesson 4 looks at
why that is a trade-off.

## 9. The API at a glance

The server has 230 addresses. The first part mostly tells who they are for:

```mermaid
flowchart LR
  E["Everyone"] --> A1["/api/public<br/>vegetables, prices, Chef"]
  E --> A2["/api/auth<br/>log in, sign up"]
  C["Customer"] --> B1["/api/customer<br/>orders, addresses"]
  S["Staff and owner"] --> C1["/api/orders, /api/sales<br/>/api/purchases, /api/staff"]
  O["Owner only"] --> D1["/api/owner<br/>settings, cash closing, team"]
  R["Rider"] --> F1["/api/delivery<br/>own deliveries"]
```

The address only gives a hint. The real check is `@PreAuthorize` on the server, listed for every address in
[ENDPOINTS.md](../api/ENDPOINTS.md).
