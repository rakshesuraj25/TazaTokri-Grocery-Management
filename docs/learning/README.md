# Learning TazaTokri

A course that teaches this project from the beginning, and AI from zero.

**Next step:** answer the questions of [Lesson 1](lesson-01.md#6-questions). Your answers also show your level.

## Files in this folder

| File | What it is for | Status |
| --- | --- | --- |
| `README.md` | Both roadmaps and your progress | Ready |
| [journey.md](journey.md) | From the first commit to today: milestones, decisions, problems we solved | Ready |
| [architecture.md](architecture.md) | What the app must do, why each technology, and the diagrams | Ready |
| [lesson-01.md](lesson-01.md) | Chapter 1: an order with numbers, how to explain the app, the questions | Ready, waiting for answers |
| `features.md` | Six features in depth, short notes on the rest | Comes with lessons 6 and 7 |
| `ai.md` | How our AI works | Comes with lessons 10 to 20 |
| `interview.md` | Pitches, questions and real problems, in your own words | Comes with lessons 23 to 25 |

The other guides are not copied here. See the list in the main [README](../../README.md#guides).

## The two roadmaps

```mermaid
flowchart TB
  subgraph SE["Software engineering"]
    direction TB
    L1["1 to 3: big picture, architecture, one request"] --> L3b["3b: React and TypeScript"]
    L3b --> L4["4 and 5: database, security"]
    L4 --> L6["6 and 7: workflows, harder problems"]
    L6 --> L8["8 and 8b: testing, Git, release"]
    L8 --> L9["9: our timeline"]
  end
  subgraph AI["AI from zero"]
    direction TB
    A10["10 and 11: AI and LLMs"] --> A12["12: prompts and APIs"]
    A12 --> A13["13: tool calling"]
    A13 --> A14["14: embeddings and RAG"]
    A14 --> A15["15 to 18: images, safety, privacy, testing"]
    A15 --> A19["19 and 20: when not to use AI"]
  end
  SE --> X["21 and 22: what we improved, what went wrong"]
  AI --> X
  X --> Y["23 to 25: explaining it, interviews"]
```

**Order:** lessons 1 to 3 first. After that, one AI lesson for every two software lessons, so both grow together.

**Six features in depth:** online orders, Quick Sale with offline bills, payments and refunds, delivery with the customer's
code, stock and purchases, the AI assistant. The other features get a short note.

## How each lesson works

The shop problem, the idea, a diagram, the real code, why we chose it, common mistakes. Then a 5-line
summary, 3 questions and one small exercise. The next lesson starts when the student says "next".

Rules: change nothing outside this folder, commit only when asked, and use no secrets, no customer
details and no real sales figures.

## Lessons

File paths are short: `order/` means `backend/src/main/java/com/tazatokri/order/`, and `features/` means
`frontend/src/features/`.

### Part 1: The project

| # | Lesson | Main files | Status |
| --- | --- | --- | --- |
| 1 | [The big picture](lesson-01.md): problem, users, features | `README.md`, `frontend/src/app/router.tsx` | Taught 29 Dec 2026, waiting for answers |
| 2 | Architecture, and why one backend | `docs/RULES.md` §3, `docs/DEPLOYMENT.md`, `docker-compose.yml` | |
| 3 | One request from click to database and back | `features/catalog/`, `frontend/src/lib/api.ts`, `catalog/PublicCatalogController.java` | |
| 3b | React and TypeScript: components, state, forms, data from the server | `features/cart/store.ts`, `features/orders/hooks.ts`, `features/orders/pages/CheckoutPage.tsx` | |
| 4 | Database design, Flyway, transactions | `backend/src/main/resources/db/migration/`, `order/CustomerOrder.java` | |
| 5 | Security: login, JWT, roles, limits | `auth/JwtService.java`, `auth/JwtAuthFilter.java`, `common/SecurityConfig.java`, `common/RateLimitFilter.java` | |
| 6 | Main workflows: order, payment, delivery, sale, purchase, cash | `order/OrderFlowService.java`, `payment/`, `delivery/DeliveryService.java`, `sales/SaleService.java`, `purchase/PurchaseService.java`, `report/CashClosingService.java` | |
| 7 | Harder problems: offline bills, no double bills, stock, alerts, languages | `sales/OfflineSaleService.java`, `frontend/src/lib/idempotency.ts`, `inventory/InventoryService.java`, `push/`, `frontend/src/i18n/` | |
| 8 | Testing, checks, release, backups | `docs/TESTING.md`, `.github/workflows/ci.yml`, `docs/DEPLOYMENT.md`, `docs/BACKUPS.md` | |
| 8b | Git, branches, pull requests, Docker | `docs/RULES.md`, `backend/Dockerfile`, `docker-compose.yml` | |
| 9 | How we progressed: the phases as a timeline | `docs/PROGRESS.md` | |

### Part 2: AI from zero

| # | Lesson | Main files | Status |
| --- | --- | --- | --- |
| 10 | AI, machine learning, deep learning, generative AI, LLMs | Concepts | |
| 11 | How an LLM works: tokens, context, temperature, hallucination | Concepts, `ai/GeminiProvider.java` | |
| 12 | Prompts, structured output, calling an AI from Java | `ai/GeminiProvider.java`, `ai/AiAssistantService.java` | |
| 13 | Tool calling | `assistant/AssistantService.java`, `assistant/AssistantTools.java` | |
| 14 | Embeddings and RAG | `assistant/GuideService.java`, `backend/src/main/resources/guide/` | |
| 15 | Reading images with AI | `ai/BillPhotoReader.java` | |
| 16 | AI with safety limits | `assistant/PriceSuggestionService.java`, `assistant/MorningMessageService.java`, `chef/ChefService.java` | |
| 17 | Privacy, prompt injection, limits, failures | `docs/RULES.md` §3, `assistant/AssistantService.java` | |
| 18 | Testing AI answers, cost, speed | `assistant/QuestionCheckService.java`, `docs/PROGRESS.md` | |
| 19 | Where we chose not to use AI | `forecast/WeekdayPattern.java`, `report/TrendingService.java`, `ai/CustomerListService.java` | |
| 20 | Not used here: fine-tuning, vector databases, agents, MCP | Concepts, official documentation | |

### Part 3: Optimization and lessons learned

| # | Lesson | Main files | Status |
| --- | --- | --- | --- |
| 21 | What we optimized, before and after | `docs/PROGRESS.md`, `catalog/CatalogCache.java`, `backend/Dockerfile`, `application-prod.properties` | |
| 22 | What went wrong and what it teaches | `docs/PROGRESS.md` | |

### Part 4: Explaining the project

| # | Lesson | Main files | Status |
| --- | --- | --- | --- |
| 23 | Short and long versions for each listener | Notes from lessons 1 to 22 | |
| 24 | Interview questions and answers | Notes from lessons 1 to 22 | |
| 25 | Mock interview | None | |

## Ideas you have already met

They are all in our code. That does not mean you know them yet: **Can explain** gets a date only after you explained the
idea or solved an exercise.

| Idea | Where it is in TazaTokri | Lesson | Can explain |
| --- | --- | --- | --- |
| REST API, controller, service, repository | `order/CustomerOrderController.java`, `order/OrderService.java` | 3 | |
| DTO and input checks (`@Valid`) | `order/PlaceOrderRequest.java` | 3 | |
| Component, hook, state, server data | `features/orders/hooks.ts`, `features/cart/store.ts` | 3b | |
| Entity, relation, foreign key, index | `order/CustomerOrder.java`, `order/OrderItem.java` | 4 | |
| Database migration | `backend/src/main/resources/db/migration/` | 4 | |
| Transaction and row lock | `inventory/InventoryService.java` | 4 | |
| Login token (JWT), roles, password hash | `auth/JwtAuthFilter.java`, `common/SecurityConfig.java` | 5 | |
| State machine | `order/OrderLifecycleAuditService.java` | 6 | |
| Webhook and signature | `payment/RazorpayWebhookController.java` | 6 | |
| Idempotency (the same request twice counts once) | `frontend/src/lib/idempotency.ts`, `order/OrderService.java` | 7 | |
| Offline first | `sales/OfflineSaleService.java` | 7 | |
| Unit, integration and end-to-end tests | `backend/src/test/`, `frontend/src/tests/`, `frontend/tests/` | 8 | |
| Automatic checks (CI), Docker, release | `.github/workflows/ci.yml`, `backend/Dockerfile` | 8, 8b | |
| Tool calling | `assistant/AssistantTools.java` | 13 | |
| Embeddings and RAG | `assistant/GuideService.java` | 14 | |
| Cache | `catalog/CatalogCache.java` | 21 | |

## My level

Filled in from your lesson answers.
