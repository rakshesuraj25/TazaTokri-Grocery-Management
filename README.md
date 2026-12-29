# TazaTokri

The app that runs a real family vegetable shop in India: counter sales, online orders, delivery, stock,
purchases and daily cash, in English, Marathi and Hindi.

**Live:** https://tazatokri-grocery-management.pages.dev

![The shop: today's vegetables, free delivery sign and order status](docs/screens/shop.webp)

| Who | Where | What they do |
| --- | --- | --- |
| Customer | `/shop` | Browse, order, pay by Razorpay or cash on delivery, track orders |
| Owner and staff | `/staff` | Quick Sale, orders, stock, purchases, prices, reports, cash closing |
| Delivery rider | `/delivery` | See today's deliveries, collect payment, mark delivered |
| Shop TV | `/display/prices` | Public price board that refreshes by itself |

## Screens

All names, orders and amounts in these pictures are made up.

| Counter: Quick Sale | Owner's dashboard, dark mode |
| --- | --- |
| ![Quick Sale at the counter](docs/screens/counter.webp) | ![Dashboard in dark mode](docs/screens/today-dark.webp) |

| Shop on a phone | Prices and stock | Delivery rider |
| --- | --- | --- |
| ![Shop on a phone](docs/screens/phone-shop.webp) | ![Setting prices and stock by voice, typing or tapping](docs/screens/phone-quick.webp) | ![Deliveries of a rider](docs/screens/phone-rider.webp) |

## How it works

```mermaid
flowchart LR
    P["Customer, owner, staff, rider<br/>phone, tablet or PC"] --> W["Website<br/>React on Cloudflare Pages"]
    W -->|"HTTPS, JSON"| B["Backend<br/>Spring Boot on Render"]
    B --> D[("Database<br/>TiDB, works like MySQL")]
    B --> R["Razorpay<br/>online payment"]
    B --> G["Google Gemini<br/>help for the shop, recipes"]
```

The website only shows and sends. Prices, stock, payments and who may do what are always checked by the backend.

## Structure

```text
backend/             Spring Boot app: one package per business area (order, sales, inventory, ...)
frontend/            React app: one folder per business area in src/features
docs/                PROGRESS, RULES, TESTING, DEPLOYMENT, ENVIRONMENT and BACKUPS guides
infra/               Nginx settings used by Docker Compose
scripts/             Security check for backend libraries, run by GitHub
docker-compose.yml   MySQL, backend and frontend together
```

**Backend:** Java 21, Spring Boot 4, JPA, Spring Security, Flyway, MySQL 8.4 / TiDB.
**Frontend:** React 19, TypeScript, Vite, TanStack Query, Tailwind CSS 4, installable as an app (PWA).

It is one backend (a modular monolith), not microservices: one shop needs one thing that is easy to run.

## Branches

| Branch | What it is |
| --- | --- |
| `main` | Finished and tested work. Every change arrives by pull request |
| `qa-tidb` | The live app. Every push goes live, so it only gets a release pull request from `main` |

## Run it on your PC

You need Node.js 22, Java 21 and MySQL 8.4. Commands are for PowerShell.

1. Copy `.env.example` to `.env` and fill it in. Also add `DB_PASSWORD`, the password of the MySQL user
   that creates the tables.
2. Start the backend at http://localhost:8080:

   ```powershell
   cd backend
   ./mvnw spring-boot:run
   ```

3. In a second window, start the frontend at http://localhost:5173:

   ```powershell
   cd frontend
   npm install
   copy .env.example .env
   npm run dev
   ```

Docker Compose runs all three together, but its web server uses HTTPS, so it also needs a certificate in
`infra/certs/` (`fullchain.pem` and `privkey.pem`).

## Check your changes

| In `frontend/` | In `backend/` |
| --- | --- |
| `npm run typecheck` | `./mvnw test` |
| `npm run lint` | |
| `npm test` | |
| `npm run build` | |
| `npm run check:images` | |

GitHub runs the same checks on every push to `main` and `qa-tidb`. Some backend tests need a real
MySQL; with Docker running, `./mvnw test "-Dmysql.tests=docker"` starts one for them.

## Guides

- [API addresses](docs/api/ENDPOINTS.md): every backend address and who may call it
- [Progress](docs/PROGRESS.md): what is done, what is live and what is next
- [Plan of phases 7 to 12](docs/PLAN.md): how those phases were planned, on free plans only
- [Shop research](docs/SHOP-RESEARCH.md): what we learned from other grocery shops, and what we built from it
- [Rules](docs/RULES.md): safety, branches, code style and responsive UI rules
- [Testing](docs/TESTING.md): checks to run before a pull request and after a release
- [AGENTS.md](AGENTS.md): short working rules for this repository
- [Deployment](docs/DEPLOYMENT.md): where the app runs, how to release it and how to undo a release
- [Environment](docs/ENVIRONMENT.md): every setting and what it does
- [Backups](docs/BACKUPS.md): how to get and restore a backup
- [Vegetable photos](frontend/docs/PHOTO_GUIDE.md): how to add one, with its source and licence
