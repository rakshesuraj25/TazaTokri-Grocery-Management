# Plan: Phases 7 to 12 (free tiers only)

What we will build, what is needed from the owner, and what can go wrong.
Finished work moves to [PROGRESS.md](PROGRESS.md). **Last updated:** 25 December 2026

## 1. What I need from you

Never send passwords or keys in chat. You type them into the website yourself.

| # | What | For | Needed by |
| --- | --- | --- | --- |
| 1 | Shop's legal name, full address, phone number, email | Contact and policy pages | Before releasing Phase 7 |
| 2 | Name of the person customers complain to | Contact page | Before releasing Phase 7 |
| 3 | Read and approve the policy pages | They speak for your shop | Before releasing Phase 7 |
| 4 | Free Sentry account; put its address in Render as `SENTRY_DSN` | Crash alerts | After releasing Phase 7 |
| 5 | How much stock to keep back for the counter (for example 1 kg) | Counter reserve | Phase 8 |
| 6 | Biggest cash order for a new customer, and for how many orders | Cash order limit | Phase 9 |
| 7 | Free Cloudflare R2 storage (may ask for a card) | Refund and bill photos | Phase 9 |
| 8 | Daily sales and purchases entered in the app, for 2 to 3 months | Forecast and AI | Phase 11 |
| 9 | 10 to 15 photos of real supplier bills | Bill photo test | Phase 11 |

## 2. Can it all be done properly?

| Phase | What | Can it be done? |
| --- | --- | --- |
| 7 Safety | Password reset, phone check, crash alerts, policy pages, website protection | Yes |
| 8 Correct stock | Daily count, counter reserve, "if not available", real wastage | Yes. Works only if staff count every day |
| 9 Trust and orders | Phone alerts, price poster, freshness label, quick refund, cash limit | Yes. iPhones must add the app to the home screen first |
| 10 Speed and weak internet | Faster list, offline billing | List: yes. Offline billing: possible, but the hardest and riskiest step |
| 11 Smarter AI | Forecast, festival list, price effect, bill photos | Only after 2 to 3 months of real sales |
| 12 Code quality | Smaller files, API documents, more tests, SQL Server practice | Yes. Customers will not notice it |

## 3. What can go wrong

| Risk | How we prevent it |
| --- | --- |
| Someone tricks the shop into resetting another person's password | The code is sent only to the number on the account. It works once, for 30 minutes, with 5 tries |
| Staff mark a wrong number as checked | The screen says to compare the sender's number. The app keeps who did it and when |
| An error report leaks customer data | Phone numbers, emails, codes and keys are removed before sending. A test checks it |
| Policy pages promise something the shop does not do | They describe only what the app does now. You read them before release |
| Free server sleeps; first visit takes about a minute | Uptime check keeps watch; a paid server is the only full fix |
| A free limit runs out (AI, database, server hours) | The app keeps working without AI. We check database and server use each month |
| Two offline counters sell the last 1 kg | Bills are never lost; the app shows the shortage for the owner to correct |
| The same offline bill is uploaded twice | Every bill already has its own number that the server accepts once |
| AI gives advice from too little data | It stays off, or says "not enough data", until there is enough |
| A new version breaks the live shop | Tests, a pull request, your yes, nightly backup, and going back to the old version |
| A database change fails | Only new tables and columns are added. Old migrations are never edited |

## 4. Steps

**Phase 7: Safety**

- [x] 7.1 Password reset with a one-time code from the owner
- [x] 7.2 Phone check for new customers
- [x] 7.3 Crash alerts through Sentry's free plan
- [x] 7.4 Privacy, terms, refund and contact pages in three languages
- [x] 7.5 Other websites cannot embed ours
- [x] 7.6 Health check in Render is `/actuator/health/liveness` (was `/actuator/health`, which also asks the database: a
  short database problem would have restarted the app)

**Phase 8: Correct stock**

- [x] 8.1 Daily count of the 10 riskiest items
- [x] 8.2 Counter reserve
- [x] 8.3 "If not available": replace, call me or remove
- [x] 8.4 Each vegetable's real wastage in its price

**Phase 9: More trust, more orders**

- [x] 9.1 New-order alert on the owner's phone
- [x] 9.2 Order updates for customers
- [x] 9.3 Daily price poster for WhatsApp Status
- [x] 9.4 "Arrived today" label from purchases
- [x] 9.5 Quick refund request with a photo
- [x] 9.6 Cash order limit for new customers (0 = off until the owner sets it)

**Phase 10: Speed and weak internet**

- [x] 10.1 Vegetable list kept in memory for 30 to 60 seconds
- [x] 10.2 Offline counter billing

**Phase 11: Smarter AI (needs real sales first)**

- [x] 11.1 Demand forecast by weekday (built; it starts only after 60 days with sales, and only if it beats the average)
- [x] 11.2 Festival buy list (built; extra is 0% until the owner picks it; dates are filled in for 2027 only)
- [x] 11.3 Price effect (built; needs 10 cheaper and 10 dearer days of a vegetable)
- [x] 11.4 Bill photo score (built; photo reading stays off until 10 to 15 real bills are tested)
- [x] 11.5 Fixed AI question test (built; run it on the live app after a release, it needs the real key)

**Phase 12: Code quality and learning**

- [x] 12.1 Split `DeliveryService` (1,162 lines became 479, plus four small files; no behaviour changed)
- [x] 12.2 API documents ([docs/api](api/ENDPOINTS.md); a test keeps them the same as the code)
- [x] 12.3 MySQL tests on the PC (Testcontainers; GitHub uses the same starter)
- [x] 12.4 Browser tests from 3 to 8; libraries with security notes updated
- [x] 12.5 SQL Server on the branch `practice-sql-server`, never live (tables, sample data and queries; the app itself
  does not run on it)
