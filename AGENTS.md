# AGENTS.md

Instructions for AI coding assistants (Claude Code, Codex, Copilot and others) working in this repository.
People can read it too: it is the short version of how to work here.

## What this is

TazaTokri runs a real family vegetable shop in India: counter sales, online orders, delivery, stock,
purchases and daily cash, in English, Marathi and Hindi. Mistakes cost real money, so be careful and
check your work. Read [README.md](README.md) for the layout and [docs/RULES.md](docs/RULES.md) for the
rules. This file does not repeat them.

## Before you change anything

1. Read [docs/PROGRESS.md](docs/PROGRESS.md) to see what is done and what is next. Do not redo finished
   work.
2. Read the code you are changing and its tests. Follow the patterns already there.
3. Work on a new branch from the latest `main`. Never commit to `main` or `qa-tidb` directly.

## Hard limits

- **Never push to `qa-tidb` or merge a release without the owner's explicit yes.** It goes live.
- Never edit a Flyway migration that already ran (`V1`–`V32` on the live database). Add a new one.
- Never run destructive database commands, never touch the live database directly.
- Never commit, print or ask for secrets (`.env`, passwords, keys, tokens).
- Never put real customer names or phone numbers in tests, screenshots, logs or reports.
- Never change prices, cash, refund or stock rules without the owner agreeing first.
- No new libraries without a clear reason. No jQuery: React owns the DOM (see RULES §5).
- AI (Google Gemini) may receive shop numbers and our own shop guide only, for the owner and staff, on the free
  tier. Bill photos only when `BILL_PHOTOS_ENABLED` is on, cut to the item lines. For customers only TazaTokri Chef
  uses AI: it sends a dish and choices from our own lists, never what a customer typed or who they are. Never
  customers' lists, customer data, phone numbers, addresses, passwords or payment details. Owner decisions, 24 and
  28 Dec 2026; see RULES §3.

## Where things are

| Need | Look in |
| --- | --- |
| A business area (backend) | `backend/src/main/java/com/tazatokri/<area>/` |
| A business area (frontend) | `frontend/src/features/<area>/` (`api.ts`, `hooks.ts`, `types.ts`, `pages/`, `components/`) |
| Text shown to users | `frontend/src/i18n/locales/en.json`, `mr.json`, `hi.json` (change all three) |
| Shared UI pieces | `frontend/src/components/` (`DataTable`, `MoneyDisplay`, `PriceTag`, `PageHeader`, `ui/`) |
| Colours, fonts, radius, dark mode | `frontend/src/styles/globals.css` |
| Database changes | `backend/src/main/resources/db/migration/` |
| Settings | [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) |
| Release steps | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |

## How to work

1. **Understand** the request; ask only when the answer changes what you build.
2. **Plan** small steps; one pull request per task.
3. **Build** following [docs/RULES.md](docs/RULES.md): phone first, all three languages, no sideways scroll.
4. **Test** with the commands in [docs/TESTING.md](docs/TESTING.md). For UI changes, look at the screen at
   360, 768 and 1280 px.
5. **Report** honestly: what changed, what was tested, what failed, what you could not check.
6. **Update** [docs/PROGRESS.md](docs/PROGRESS.md) when a task is done.

## Talking to the owner

The owner is learning software development. Explain in plain language, say why as well as what, and
keep updates short. Decisions about money, releases and business rules are theirs.
