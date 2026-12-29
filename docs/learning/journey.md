# The journey of TazaTokri

How the project grew, from the first commit to today (29 December 2026). What each phase holds, in detail, is in
[PROGRESS.md](../PROGRESS.md). This page tells the story behind it.

**In numbers:** 218 commits since 18 November 2026, 33 database migrations, 58 tables, 25 business areas in the backend.

## Before the first commit

Git cannot tell this part, because the first commits already hold a working website and server. Only you know it, and it is
the first thing an interviewer asks.

> **Write here, in 5 or 6 lines:** who had the problem, what went wrong in the shop, and what you built first.

## Milestones

```mermaid
timeline
  title TazaTokri, November and December 2026
  18 to 19 Nov : First commits : Frontend and backend folders : Retention, combos, delivery code
  20 to 21 Nov : Tests on a real MySQL : Loyalty, offers, supplier payments, backups
  23 to 30 Nov : New design : Made to work on TiDB : Daily order numbers : Faster pages
  17 to 19 Dec : Audit and hardening : Problem reports : Cash closing kept in the database
  20 to 23 Dec : One pull request per task : Cancel a bill : New look : Reports and buy list
  23 to 25 Dec : AI assistant : Morning message : Price suggestions : Phases 7 to 12
  26 to 27 Dec : Crash fixed : 76 vegetables, dishes : Database moved to Singapore
  28 to 29 Dec : Prices and stock by voice : TazaTokri Chef : Classic look
```

| When | What we built | Why the shop needed it | Migrations |
| --- | --- | --- | --- |
| 18–19 Nov | Website and server in two folders; combos, saved baskets, delivery code | One system for counter, orders and delivery | `V1`–`V4` |
| 20–21 Nov | Tests on a real MySQL; loyalty, offers, supplier payments, backups | Know what we owe suppliers, bring customers back, never lose data | `V5`–`V9` |
| 23–30 Nov | New design, account security, TiDB, daily order numbers, history of every order | A free cloud database, and a short number to call out at the counter | `V10`–`V11` |
| 1 Dec | Delivery areas saved in the database | The owner decides where we deliver | `V12`–`V13` |
| 17–19 Dec | Audit: safer login, refunds and stock; problem reports; cash closing kept | Real money needs real safety | `V14`–`V18` |
| 20–22 Dec | Small pull requests; cancel a wrong bill; new look; buy list, profit, day summary | Fast counter, and answers for the owner in the evening | `V19` |
| 23–24 Dec | Missed sales, mandi prices, AI assistant | Ask the shop's numbers in your own language | `V20`–`V22` |
| 25 Dec | AI helpers, price suggestions, phases 7 to 12 | Safer accounts, correct stock, billing without internet | `V23`–`V29` |
| 26–27 Dec | Phases 13 to 18; server memory fixed; database moved | A friendlier shop on a steady server | `V30`–`V32` |
| 28–29 Dec | Phases 19 to 22; TazaTokri Chef | Easier prices and stock, and ideas what to cook | `V33` |

Good to know when you read the history:

- There are **no commits from 2 to 16 December**.
- "Phase 1" in the November commits is an **older numbering**. Today's phases 0 to 22 are the ones in PROGRESS.md.
- **The pilot with 20 customers is not finished** (phase 2), and online payment still runs with Razorpay's test key. Never
  claim customer numbers.

## The order in which features grew

Each step needed the one before it.

```mermaid
flowchart LR
  A["Vegetables and prices"] --> B["Stock ledger"]
  B --> C["Counter bills"]
  B --> D["Online orders"]
  B --> E["Purchases"]
  D --> F["Payment and delivery"]
  C --> G["Cash closing"]
  F --> G
  E --> H["Profit and wastage"]
  G --> H
  H --> I["Buy list and forecast"]
  I --> J["AI assistant and price suggestions"]
```

The AI came last on purpose: it explains numbers that the reports already work out, so it does not have to guess.

## Decisions and their price

Every decision gives something and costs something. Being able to name both is what makes you sound like an engineer.

| Decision | What we get | What it costs | When we would change it |
| --- | --- | --- | --- |
| One backend, split into business folders | Easy to run, and one transaction can cover order, stock and points | All parts are released together | When one area needs its own team or its own server |
| Stock is a list of movements, not one number | We can always say why the stock is what it is | The stock must be added up | When adding up becomes slow |
| Lock the vegetable before its stock changes | Two people cannot sell the last kilo twice | The second one waits a moment | If many people wait for the same vegetable |
| The server looks up every price | Nobody can change a price in the browser | One more question to the database | Never |
| Each cart and each bill has its own key | Tapping twice, or sending again, makes one order | The key must be made and kept on the phone | Never |
| TiDB Cloud, free plan | Speaks MySQL, no server to look after | Small differences from MySQL cost us several fixes | If the free plan is too small |
| Small free server | No monthly cost | 512 MB of memory and a slow start | When the shop earns from online orders |
| Gemini, free plan | No cost while we learn | Daily limits, and no customer data may be sent | If customers should get the full assistant |
| Our own rules read shopping lists, not AI | Free, quick, private, always the same answer | New words must be added by hand | If the rules miss too much |

## Problems we solved

Good stories for an interview. Tell each one in this order: problem, cause, fix, lesson.

| Problem | Cause | Fix | Lesson |
| --- | --- | --- | --- |
| Row locks worked on MySQL but not on TiDB | Hibernate wrote `FOR UPDATE OF <alias>`, which TiDB does not accept | Our own SQL with a plain `FOR UPDATE` (`e39ce70`) | "Compatible" is not "the same". Test on the database you really use |
| A migration failed on TiDB | One `ALTER TABLE` did several things at once | Split into two (`7bec921`) | Small migrations are easier to repair |
| The date of the daily order number could move by a day | A date was converted between India time and world time on its way to the database | Send the date as plain text, `2026-11-29` (`3a89726`) | A calendar date is not a moment in time |
| Cash closings were gone after a restart | They were not saved in the database | Own table, `V18` (`4d40711`) | Anything that must survive a restart belongs in the database |
| The assistant stopped after about 8 questions | The model allowed 20 free requests a day, and one question needs 2 to 5 | Another main model, the old one as backup | Know the limits of an outside service before you depend on it |
| The live server went down at 7:00 on 26 December | The first morning message needed more than 512 MB | Start options for a small server; two jobs never start together (`d14431e`) | Test with the same limits as the live server |
| Saving a bill was slow | A bill asks the database 24 questions, and each took about 70 ms to Tokyo | Fewer questions, and the database moved next to the server | Distance costs time. Count the questions first |
| Suggested prices used purchases that never arrived | Cancelled purchases were still counted | Only purchases that really arrived count (phase 19) | When something can be cancelled, check every report that adds it up |

More of them come in lessons 21 and 22.
