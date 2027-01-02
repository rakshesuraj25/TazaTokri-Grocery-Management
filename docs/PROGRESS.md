# Progress

What is done, what is live and what is next. Update this file when a task is finished
(see [RULES.md §7](RULES.md#7-definition-of-done)).

**Last updated:** 2 January 2027
**Live:** `qa-tidb` at `b90ec04` (release PR #120, 2 January 2027, 23:20). Everything up to phase 29 is live.
**Database:** in Singapore since 27 December 2026, next to the server (before: Tokyo). Flyway at `V36` live (`V35` own photos of vegetables and `V36` own photos of dishes, released 30 Dec 2026; `V34` city prices and delivery hours, released 29 Dec 2026; `V33` recipes of TazaTokri Chef, released 28 Dec 2026; `V32` new phone number and stored photos, released 27 Dec 2026; `V31` own profile photos and `V30` profile picture, released 26 Dec 2026; `V25`–`V29` phases 7 to 11, and before that `V24` price suggestions and `V23` morning messages, released 25 Dec 2026; `V20` availability history, `V21` mandi prices, `V22` assistant log and monthly notes, released 23 Dec 2026).

We work in phases, not dates. A phase moves on when its work is done and checked.

## Summary

| Phase | What it is | Status |
| --- | --- | --- |
| 0 | Hosting, backups and safety | ✅ Done |
| 1 | Screen and money fixes | ✅ Done, live |
| 2 | Real-shop pilot (20 customers) | 🟡 App ready; shop-side steps left |
| 3 | Better look and feel | ✅ Done, live |
| 4 | Reports and smart help (no outside AI) | ✅ Done, live |
| 5 | Smart shop: insights, mandi prices, AI assistant | ✅ Done, live; assistant on for owner and staff (Gemini free tier) |
| 6 | Upkeep: security, health, tidy-up | 🔁 Ongoing; first round done |
| 7 | Safety: password help, phone check, crash alerts, policy pages | ✅ Done, live |
| 8 | Correct stock: daily count, counter reserve, replacements, real wastage | ✅ Done, live |
| 9 | More customers: phone alerts, price poster, arrived today, cash limit | ✅ Done, live |
| 10 | Fast and offline: list kept in memory, counter billing without internet | ✅ Done, live |
| 11 | Smarter buying: weekday and festival forecast, price effect, bill photo score, AI test | ✅ Done, live |
| 12 | Code quality: smaller delivery files, API documents, MySQL tests on the PC, updated libraries | ✅ Done, live |
| 13 | Colour, welcome and the whole market: section colours, greeting, rate board, 76 vegetables with photos | ✅ Done, live |
| 14 | A place for everyone: profiles, the team, waiting work, natural movement, cheaper now, fresh tips | ✅ Done, live |
| 15 | Steady and quick: less memory, fewer questions to the database, database nearer | ✅ Done, live |
| 16 | Living pictures: vegetables that greet, a rate board to scroll, your own profile photo | ✅ Done, live |
| 17 | What are you cooking?: dishes that fill the cart, details of every vegetable, price per kilo, a cart that helps | ✅ Done, live |
| 18 | Open points: new phone number with the shop's code, photos that stay, APMC Pune first, dishes in the empty cart | ✅ Done, live |
| 19 | Easier every day: cancelled purchases, dish photos, rates inside the list, faster prices and stock, a livelier AI helper | ✅ Done, live |
| 20 | TazaTokri Chef: recipes and menus with AI, tempting dish cards, the Healthy Tokri with sprouts, a tomato for the AI | ✅ Live |
| 21 | Classic look in light and dark, stock on the same tap as the price, 88 dishes with 59 from Maharashtra | ✅ Live |
| 22 | Final polish: a scooter that rides, a catalog in chapters, everyday words on the money pages | ✅ Live |
| 23 | Fair prices and delivery times: suggestions follow the city, two delivery rounds, a simpler day for owner, staff and riders | ✅ Live |
| 24 | No order gets lost: payments found by the server, one to-do list for staff, a bar at the bottom for every role, "Buy again" | ✅ Live |
| 25 | Easy orders: one steady order, days, "To confirm" and sorting; better real photos of dishes, vegetables and the empty cart | ✅ Live |
| 26 | Your own photos: camera or gallery for every vegetable and dish, in the shop at once | ✅ Live |
| 27 | End-to-end review: safer payments, cancels and login limits; server messages in three languages; clear words without internet; ten more dish photos | ✅ Live |
| 28 | Delivery code made easy: it shows by itself and stays the same, clear steps for the rider, the shop approves with one tap on a reason | ✅ Live |
| 29 | A new look for the whole app, "Fresh Market"; vegetables are found by typing; our own calendar; Undo in the cart | ✅ Live |
| 30 | Our own brand, "Sheti to ghar": Paithani colours and border, Warli drawings, the tokri; villages, seasons, festivals; larger text; who changed which setting | ✅ On `main`, waits for a release |
| 31 | Very fresh colours, 133 dishes with recipes, better pictures, and a plan for the market on free plans only | ✅ On `main`, waits for a release |

## Phase 0 — Hosting, backups and safety ✅

- Website on Cloudflare Pages, backend on Render, database on TiDB Cloud ([DEPLOYMENT.md](DEPLOYMENT.md)).
- Nightly encrypted backups to a private GitHub repository, with an automatic restore test
  ([BACKUPS.md](BACKUPS.md)). Database password and backup passphrase rotated and checked.
- Uptime monitoring on Better Stack. Unused Cloudflare Workers project removed.

## Phase 1 — Screen and money fixes ✅

- Units on every order quantity; plain status words for customers in all three languages; pincode shown once.
- Quick Sale shows only items available today; TV price board pages itself and survives outages.
- Tablet (1024 px) counter layout fixed.
- "Sales booked" and "money received" reported separately; UPI refunds counted in reports and cash closing.
- Cash closings saved in the database (`V18`); backend tests run in India time.

## Phase 2 — Real-shop pilot 🟡

**App work (done):**

- Counter login lasts 12 hours; an unfinished bill survives refresh and log-out.
- Owner can cancel a wrong bill (`V19`): today only, before cash closing, once, with a reason; stock goes
  back and reports exclude it.
- Counter layout, everyday Marathi and Hindi words, dispatch board wording.
- Test proving cash closings survive a backend restart (B6).

**Pilot decisions:** 20 customers · ends after 50 online orders and 300 counter bills · customers message
the owner's WhatsApp · checkout completion measured by asking customers (no tracking code) · online
payment stays on with the Razorpay **test** key.

**Left (shop side, by the owner):**

- [ ] Family checks the wording sheet (`pilot-papers/wording-check.xlsx`, 702 lines)
- [ ] Practice day for staff with the counter guide (English, Marathi, Hindi)
- [ ] Open *Cash Closing → History* after a normal day to confirm closings are kept
- [ ] Invite the 20 customers (message ready in `pilot-papers/customer-invite.txt`)

## Phase 3 — Better look and feel ✅

| Step | What | PR |
| --- | --- | --- |
| 3.1 | Design rules: whole-rupee prices for customers, one corner radius, one heading font, translated units, dark mode | #18 |
| 3.2 | Faster counter: Quick Sale list mode, bigger tap targets | #19 |
| 3.3 | Customer shop and packing screen tidy-up | #20 |
| 3.4 | Owner "day at a glance", folding rider cards, rider cash card | #21 |
| — | Dark mode button on phones | #23 |
| — | Responsive sweep: every screen checked at 360/768/1024/1280 px | #36 |

## Phase 4 — Reports and smart help ✅

All rules-based on our own data; no data leaves the app.

| Step | What | PR |
| --- | --- | --- |
| 4.1 | Tomorrow's buy list, grouped by cheapest supplier | #25 |
| 4.2 | Profit and wastage per vegetable (7 and 30 days) | #26 |
| 4.3 | End-of-day summary and warnings on the owner dashboard | #27 |
| 4.4 | Customers paste a shopping list and review the basket | #28 |

## Phase 5 — Smart shop ✅

Agreed 23 December 2026. Reports first, so the AI assistant later explains real numbers instead of guessing.

**5A: insights from our own data (no AI, nothing leaves the app)**

| Step | What | Status |
| --- | --- | --- |
| 5.1 | Missed-sales report: packed short, not packed, cancelled (shop / customer), payment ran out of time, days switched off, complaints; ₹ per vegetable per month | ✅ Live (adds migration `V20`) |
| 5.2 | Slow-mover warning on the owner dashboard: in stock, nothing sold for 3 days, stock value shown (the below-cost warning already exists from 4.3) | ✅ Live |
| 5.3 | Often bought together: suggestions in the basket, combo ideas on the owner's Combos page (out-of-stock alternatives left for later: pairs don't show what can replace what) | ✅ Live |
| 5.4 | "Your usual" for customers (already existed, with "Add all usuals"); new: regulars gone quiet on the owner's Marketing page, judged against each customer's own order gap, with a call button | ✅ Live |
| 5.5 | Trending this week: row on the shop page, tag on the price board and TV pages (this week vs the usual week of the 3 before; at least 5 sales and 30% up) | ✅ Live |

**5B: India market prices (public data)**

| Step | What | Status |
| --- | --- | --- |
| 5.6 | Mandi prices: owner loads an Agmarknet / data.gov.in CSV, sees our price per kg next to the mandi's, items below mandi or over 2.5× flagged first (adds migration `V21`). Season calendar waits for a year of saved prices | ✅ Live |

**5C: role-based AI assistant (owner decided 23–24 Dec: free tier, owner and staff only)**

| Step | What | Status |
| --- | --- | --- |
| 5.7 | Foundation: Gemini (free tier, owner decision 24 Dec) through the existing Gemini connection (no new library), one chat endpoint, role from the login, read-only tools per role, daily limits, masked log (`V22`), off switch `ASSISTANT_ENABLED` | ✅ Live |
| 5.8 | Owner assistant: today, missed sales, vegetable profit, buy list, trending, bought together, quiet regulars (count only), mandi prices, stock | ✅ Live |
| 5.9 | Monthly product health note by AI on the Missed sales page; written on the 1st for the month before (en/mr/hi), owner can rewrite | ✅ Live |
| 5.10 | Customer assistant: own orders, today's prices, delivery rules, shopping list → existing check-and-add screen | ✅ Live, switched off (free tier: no customer data) |
| 5.11 | Staff (stock, today's orders without customer details, prices, how-to) and rider (own deliveries without addresses, cash to collect, how-to) | ✅ Live for staff; rider part switched off |

**Owner decisions, 23–24 Dec 2026:** AI on Gemini's **free tier**, owner and staff only, shop numbers only,
never customer data (RULES §3). Customer and rider assistants (5.10, 5.11 rider part) are built but switched off
by `ASSISTANT_ROLES=OWNER,STAFF`. Switched on 24 Dec 2026 (`GEMINI_API_KEY`, `GEMINI_ENABLED=true`,
`ASSISTANT_ENABLED=true` set in Render). Live-tested in English, Marathi and Hindi with real shop numbers.
Answers take about 20–40 seconds on the free tier (#49 raised the time limit to 60 s and stopped answers
being cut off). It answers in the language the app is set to.

**Free-limit fix (24 Dec 2026):** the assistant stopped with "too many questions" after about 8 questions,
because Google allows only 20 free requests a day on `gemini-4-hydrogen` and one question needs 2 to 5. Now
`gemini-3.5-flash-lite` (500 free requests a day) answers first and the old model is the backup. A busy Google
(503) is tried once more, the messages say whether to wait a minute or until about 1 pm, in all three
languages, and failed questions no longer count towards the person's daily limit.

**5D: AI helpers (released 25 December 2026, #58; migration `V23`)**

| Step | What | Still to prove |
| --- | --- | --- |
| 5.12 | Privacy gap closed: customers' lists and pasted bills are read by our own code only; the list photo is gone | — |
| 5.13 | Bill photo: cut to the item lines, Google reads them, unclear lines are marked and missing numbers stay empty. Own switch, off | 9 of 10 lines right on 10–15 real bills |
| 5.14 | Morning message at 7 am on the dashboard: buy, may spoil, below cost, rider cash. Numbers from our reports, sentences by AI | A few real mornings |
| 5.15 | Shop guide helper (RAG): answers from `guide/shop-guide.json` (28 parts) and names the part. The search finds the right part for 30 of 30 test questions | 27 of 30 full answers right with the real AI, with questions from staff |
| 5.16 | "Make tomorrow's buy list" fills purchase forms, one per supplier. A person checks and saves | — |
| 5.17 | Daily price suggestions (`/staff/price-suggestions`, released 25 Dec 2026, `V24`; page and real AI prices checked on live, nothing applied): the owner picks a city, margin and extra cost per kg; cost from our own purchases of the last 3 days, else the city's wholesale price; the AI adjusts within 15% and picks a true reason; the owner ticks and applies. Optional daily download with `DATA_GOV_API_KEY` | Real AI prices for a few days; the daily download with a real key |

Live check, 25 December 2026: the guide answered a refund question with its source and said it did not know about
GST invoices. Asked for APMC Pune, it answered from the average of all markets without saying so: fixed with 5.17.

Change a button name? Change it in `shop-guide.json` too; a test fails if they differ.

**Parked until real use shows a need:** price effect, festival buy list, recipe baskets, handwritten-list
photos, AI complaint sorting, delivery routes, smart Quick Sale order, cash mismatch patterns, top customers,
offers by area.

## Phase 6 — Upkeep 🔁

**Done in the first round:**

- Spring Boot 4.1.3 (critical security fix) and Tomcat 11.0.29 (#14, #31)
- npm audit fix, 21 → 12 findings, none critical (#33)
- Log clean-up: no spare generated password, no needless customer-orders call, logback warning (#34)
- CI retries the Maven download; GitHub Actions on v5 (#30)
- 19 merged branches deleted; nightly backups and live logs checked (0 errors in 24 h)
- Project docs: [RULES.md](RULES.md), [TESTING.md](TESTING.md), this file, [AGENTS.md](../AGENTS.md)

**Screen and speed round (25 December 2026):**

- Staff menu search (three languages, Ctrl+K); it only offers pages the person may open
- Every page on the same frame: less empty space, matching KPI cards, search and filters stay in view while scrolling
- Long lists load more by themselves; tables become lists on phones
- One sign for everything the AI does; the list and bill readers explain each problem line
- Faster start: 256 KB of code instead of 467 KB, phone-size photos, Marathi and Hindi fetched only when used
- An app left open during a release loads the new version by itself
- Checked on made-up data at 360 to 1600 px in all three languages, and in dark mode. No price, cash or stock rule changed

**Tidy-up (26 December 2026), waits for release:** website code that nothing used any more is gone: 9 files, 148 texts in
each language and one library. Nothing on the screens changed.

**Next upkeep items:**

- [ ] Three moderate npm findings are left, in the tool that builds the offline part (never sent to customers). They go
  away with Vite 8, which replaces the build engine: `vite.config.ts` is tuned by hand for the current one, so plan it
  as its own task and measure the start time before and after
- [ ] Other big versions that wait without hurry: Spring Boot 4.2, Recharts 3, ESLint 10, TypeScript 7
- [ ] Check *Retention & Promos* and the supplier detail page at phone width with real-looking data
- [ ] Old branch `add-db-backup` is unmerged; decide whether to keep it
- [ ] By 31 Mar 2027: check for a fixed `jjwt` (advisory GHSA-j78m-9g88-c867). The scan accepts it until then;
  `JweDecompressionTests` proves our login tokens are not affected
- [x] Front page on GitHub: screens with made-up data, a diagram of how it works, and what each branch is for (29 Dec 2026)

## Phase 7 — Safety ✅ live

- **Password reset that works.** The app said a code was sent, but nothing could send it. Now the request goes to
  the owner's *Customer help* page; the owner makes a one-time code and sends it on WhatsApp to the account's
  number. It works once, for 30 minutes, with 5 tries. Owner accounts are left out.
- **Phone check.** The customer sends a ready WhatsApp message with a code; staff type the sender's number and the
  code, and the app compares them. Order cards show *Number not checked*. No order is blocked.
- **Crash alerts.** Server and website errors go to Sentry when `SENTRY_DSN` is set, without phone numbers, emails
  or codes. Before this, nothing was ever sent.
- **Privacy, terms, refunds and contact pages** in three languages, with links on every customer page. The owner
  fills in the shop's details in *Store Settings* and should read the texts before the release.
- Other websites cannot show ours inside theirs (`frontend/public/_headers`).
- `V25` adds two columns and two tables; it has not run on the live database.

## Phase 8 — Correct stock ✅ live

- **Daily count** (`/staff/stock-count`): ten vegetables a day, chosen by last difference, wastage, sales and days
  since the last count. The app's number is hidden until the count is saved. Staff counts wait for the owner; the
  stock changes only when the owner accepts, by the difference, so sales made in between are not lost.
- **Kept for the counter**: the owner sets how many kg, bunches and pieces online customers cannot order (Store
  Settings, 0 = off). Checked in the shop, baskets, combos and when an order is placed. The counter may sell it all.
- **If something is not available**: the customer chooses at checkout (leave out, call me, something similar). While
  packing, staff can replace an item only when the customer allowed it. A replacement never costs more than the
  ordered item, also when it weighs a little more. Undo puts everything back.
- **Real wastage in prices**: wasted ÷ bought per vegetable over 30 days, from 3 purchases on, at most 30%. The owner
  switches it on; until then prices use the fixed percent and the real one is only shown.
- Migration `V26` (new tables `shop_rules`, `stock_counts`; two new empty columns).

## Phase 9 — More customers ✅ live

- **Phone alerts, free** (`push/`): a new order or a reported problem rings on phones where the owner or staff switched
  alerts on (Orders page). Customers can switch on alerts for their own order (Account, and on an open order). No new
  library and no account needed: the app makes its own key pair the first time and keeps it in `push_keys`. The text is
  locked for each phone (RFC 8291, checked with the example of the standard). Sent after the order is saved, in the
  background; a failed alert never stops an order. Only the real push services can be called. On an iPhone the app must
  first be added to the home screen.
- **Price poster** (`/staff/price-poster`): today's prices as one picture for WhatsApp Status, up to 24 vegetables in
  stock, in Marathi, Hindi or English. Made on the phone, nothing is uploaded.
- **"Arrived today"** on shop cards, from today's completed purchases.
- **Report a problem with one tap**: four reasons; typing is optional. Photo, 24 hours and the owner's decision stay.
- **Cash limit for new customers** (Store Settings, 0 = off): counts all open cash orders until the first delivery.
- Migration `V27` (new tables `push_keys`, `push_subscriptions`; one new column, 0 for everybody).

## Phase 10 — Fast and offline ✅ live

- **Vegetable list from memory** (`catalog/CatalogCache`): customers get the same list for up to 30 seconds without
  asking the database again. A new price, sale, purchase, stock change or shop limit throws it away at once, after the
  change is saved. An order never uses this copy.
- **Counter billing without internet** (Quick Sale): when there is no internet, or no answer within 15 seconds, the bill
  is saved on the phone and the customer still gets a receipt. Bills go to the server by themselves later, with their own
  time and price. The bill's key makes sure that nothing is billed twice.
- **What stays strict**: stock never goes below zero, a day whose cash is closed does not change, and the price must have
  been a price of the shop at that time. A bill that breaks one of these waits in "See bills" with the reason. Only the
  owner can count a bill of a closed day today, or remove one.
- Cash closing warns when bills still wait on that phone. A bill waits on the phone where it was made: clearing that
  browser's data loses it.
- Checked with the built app and the internet switched off: open, bill, refresh, internet back, bill sent.
- Migration `V28` (one new empty column, `sales.sold_offline_at`).

## Phase 11 — Smarter buying ✅ live

- **Weekday pattern** (`forecast/WeekdayPattern`): needs 60 days with sales. Every time it is tested on the last 4 weeks
  against the plain average, and it is used only when it was closer. The buy list says which way is used and by how much
  both were off.
- **Festivals and fasting days** (`resources/festivals/festivals.json`): Ekadashi, Sankranti, Ganesh Chaturthi, Navratri,
  Diwali and more, with what people usually buy. The owner picks the extra (0, 25, 50 or 100%); 0 is the start. After three
  earlier festivals of the same kind, the shop's own sales decide. **Dates are filled in for 2027 only: add the next year
  every December.** The page warns 45 days before they run out. The vegetable lists are a starting list; the owner should
  check them.
- **Price and sales** (`/staff/price-effect`, owner): sales on cheaper and dearer days of the last 90 days. It shows what
  went together, not a cause, and never changes a price.
- **Bill photo score**: after a purchase from a photo is saved, the app counts how many lines the AI had right. Only two
  counts are kept, no bill text. Photo reading itself is still off.
- **Test the assistant** (Store Settings): 20 fixed questions in three languages, asked one by one. It checks whether the
  right data was used and whether the assistant says "I don't know" when it should.
- Migration `V29` (two empty columns, `ai_extraction_logs.lines_checked` and `lines_right`).

## Phase 12 — Code quality ✅ live

- **Delivery code in five files**: `DeliveryService` (the steps), `DeliveryBoard` (lists), `DeliveryCodes` (customer's
  code), `DeliveryPhotos` (photos at the door), `DeliveryAccess` (who may do what). The tests did not change.
- **API document** ([docs/api](api/ENDPOINTS.md)): 216 addresses with the roles that may call them; 16 are open without
  sign-in. It is made by a test, so the live app has no such page.
- **All backend tests on a PC**: `MySqlForTests` starts an empty MySQL in Docker. GitHub uses the same way.
- **Browser tests**: a cash bill sent exactly once, a bill without internet, buy list to purchase form, staff kept out of
  owner pages, customer pages on a 360 px phone in three languages.
- **Libraries**: Spring Boot 4.1.4, Razorpay, AWS, JJWT; i18next 27 (security fix), Vitest 5, jsdom 29. Frontend findings
  went from 12 (3 critical) to 3 moderate.
- **SQL Server practice** is on its own branch, `practice-sql-server`, and is never merged: all 55 tables, sample data
  and the MySQL-only queries, started with one script. The app itself does not run on it.

## Phase 13 — Colour, welcome and the whole market ✅ live

From the owner's 20 points of 25 December 2026. No price, cash, refund or stock rule changed; no database change.

- **Staff menu by the shop's day:** Today, Sell, Orders, Products, Stock, Buy, Money, Customers & team, Settings.
  Every part has its own colour and sign, also in the page title, the path at the top and the number cards. Parts can
  be folded.
- **Bars that stay at the top** change colour and get a shadow once something moves under them.
- **Greeting** by the time of day with the person's first name and the next useful job (three languages).
- **Way back:** people who work here see *Back to dashboard / counter / deliveries* in the shop. *My Orders*, *Checkout*
  and *Rewards* tell them that a customer account is needed; before, they saw "Something went wrong". The account page
  no longer asks for customer data with a shop account.
- **Shopping list:** understands spelling mistakes ("1 kg alo", "3 kg bengan", "3methikade 1kg"), offers likely
  vegetables for a line it does not know, and shows one clear card per line.
- **Rate board:** photos, price tags, clear colours, every priced vegetable, pages that turn by themselves, and one
  long list with search for a phone or tablet.
- **Price poster:** no limit of 24 any more; the rest goes on a second and third picture.
- **76 vegetables of the Pune market** (40 new) with names in three languages, everyday words for the search, a drawing,
  and 39 new photos. The photos are free ones from Wikimedia Commons, credited on `/photo-credits`; sorrel (chuka)
  has only a drawing. The owner adds them with *Catalog → Add missing vegetables*, then sets price and stock.
- **Small movements** for customers: the photo flies to the cart, the order steps fill up, a tick when an order is
  placed. Nothing moves for people who asked their phone for less movement.
- **Light and dark** is one button. Without a choice the app still follows the phone.
- Pack sizes on the shop's cards are translated ("1 जुडी", "500 ग्रॅम").

**In the live catalog since 26 December 2026:** all 76 vegetables. The 37 new ones have no price and no stock, so customers
do not see them yet; the 39 old ones were compared before and after and did not change.

**Left for the owner:** set prices and stock for the new vegetables the shop really sells, and replace the free photos with
the shop's own whenever possible.

## Phase 14 — A place for everyone ✅

From the owner's 9 points of 26 December 2026. No price, cash, refund or stock rule changed. One new database column
(`V30`: `users.avatar`, the picture a person chose).

- **Greeting** follows the clock of the phone: morning, afternoon, evening and night, with the person's first name.
- **Profile for everyone:** name, a vegetable as picture, password, and for customers their addresses. Owner and staff open
  it from the menu, riders from their page. The owner's own name replaces "TazaTokri Owner" in the greeting and on bills.
- **Team page (owner):** everybody who works here, with their roles. The owner changes a name or a role, and switches a
  login off when somebody leaves; it stops at once. A rider who still has cash cannot lose the rider role. People who
  work here can no longer delete their own account, because bills and cash belong to it.
- **Waiting work:** red numbers in the menu and a line at the top of *Quick Sale* show what waits: orders,
  packed orders without a rider, complaints and, for the owner, forgotten passwords.
- **Rider page:** the day's finished orders, the cash to give the shop, and one route through all stops.
- **Natural movement:** *Shop by category* shows every vegetable of a category in a loop, the photo flies to the cart in a
  curve, leaves fall when an order is placed, and the scooter rides while an order is on its way. Nothing moves for people
  who asked their phone for less movement.
- **New signs:** one basket drawing for the logo, the app icon, the phone alerts and the browser tab.
- **Rate board** fills every screen: TV, laptop and tablet turn pages with letters as big as possible, a phone gets a list.
- **Cheaper now:** a yellow sign and the old price crossed out when a price is at least 5% lower than a day ago, in the
  shop, on the rate board and on the poster. A price typed wrong and corrected on the same day does not count.
- **Delivery day in the cart**, before checkout. **"How to keep them fresh"** on a delivered order, for four days, only for
  what was bought.
- **Without internet** the app keeps its letters (fonts) too.
- **Small phones:** the buttons of a page go to a second row when they do not fit, instead of hiding at the edge; on the
  smallest phones (below 360 px) the three languages become one short list. Short messages use the shop's own colours.
- **Checked:** every page of every role in seven screen sizes and three languages, in the dark theme on a phone and a PC,
  and all 82 pop-up windows one by one.

## Phase 15 — Steady and quick ✅ live

From the check of the whole app on 26 December 2026.

- **15.1 Crash at 7:00, fixed (live).** On 26 December the live server needed more than its 512 MB at 7:00, when the morning
  message ran by itself for the first time, and was offline for 5 minutes. The start options were meant for big servers.
  With the new ones (`backend/Dockerfile`) the same busy test needs 414 MB at most, instead of 505 MB. The monthly note
  now runs at 7:10, so two jobs never start together. The live server also starts in 159 s instead of 293 s.
- **15.2 Fewer questions to the database (live).** Simple pages ask 2 instead of 6 and lists 4 instead of 7
  (`application-prod.properties`). `LiveDatabaseSettingsRealMySqlTest` proves with exactly the live settings that a bill
  is really saved and that a failed bill leaves nothing behind. Tried on TiDB too: 348 bills by five people at once.

- **15.3 Database moved from Tokyo to Singapore ✅ (27 December 2026),** where the server is. Every question cost about
  70 ms on the way, and saving a bill of three vegetables asks 24. Now a question takes a few milliseconds at most, and
  opening a connection 0.37 s instead of 0.83 s. All 58 tables and 1,420 rows were compared and are the same. Steps and the
  way back:
  [DEPLOYMENT.md](DEPLOYMENT.md#moving-the-database-to-another-server).
- **15.4 Change the phone number with a code the shop sends** ✅ see phase 18.
- **15.5 A safe place for delivery and complaint photos** ✅ see phase 18.

## Phase 16 — Living pictures ✅ live

From the owner's wishes of 26 December 2026. No price, cash, refund or stock rule changed. One new table (`V31`:
`profile_photos`).

- **Vegetables that greet.** 35 of our own pictures are cut out and have a face, arms and legs (`frontend/public/friends`,
  280 KB together). In the shop's banner they say "Namaste" with the person's first name, wave, and tell their name and
  price. A tap on one finds it in the shop. A person's favourites come first, with a heart. They also stand beside the
  picture on the profile page.
- **Login page:** the four pictures change by themselves, through everything that can be bought today.
- **Rate board:** it can be scrolled with the mouse wheel, a finger or the keys. When nobody touches it, it goes on by
  itself.
- **Your own photo** as profile picture: from the photos or the camera of a phone, or from a PC. A round window shows what
  will be seen; the photo can be moved and brought closer. The browser cuts out that part and makes it small (about
  20 KB). Only the person sees it, and the owner sees those of staff and riders. It is kept in the database, so a restart
  does not lose it and the nightly backup has it.
- **Light for simple phones.** The graphics chip moves the vegetables, so a slow phone is 17% busy with them, not 65% as in
  the first version. Nothing moves for people who asked their phone for less movement.
- **Found and fixed on the way:** the server took photos up to 1 MB only, and most phone photos are bigger, so reporting a
  problem with an order failed with such a photo. The website now makes it small before it sends it (6.4 MB become
  0.4 MB), and the server takes up to 5 MB.

## Phase 17 — What are you cooking? ✅ live

We looked at nine grocery shops the owner named and at four more, and compared them with ours. What we saw, what we took and
what we left out on purpose is in [SHOP-RESEARCH.md](SHOP-RESEARCH.md). No price, cash, refund or stock rule changed; no
server and no database change.

- **What are you cooking?** 29 home dishes, from pohe to undhiyu, each with the usual amounts for four people. The customer
  chooses a dish and the number of people, and the vegetables go in the cart in the fewest packs that are enough. A dish is
  shown when its main vegetable and most of the others are in stock: eight a day, in another order every day. Search finds
  dishes too. The list is `frontend/src/features/dishes/dishes.ts`; no AI is used.
- **Details of a vegetable:** a tap on its name opens a panel with every size and price, how to keep it fresh, dishes to
  cook with it and what others buy with it. It has its own link, so it can be shared.
- **Price of a kilo** beside every smaller pack, so packs can be compared.
- **A cart that helps:** it opens for guests too, and only the checkout asks for a login. An empty cart offers the usual
  vegetables, what others buy this week and *paste your list*. The bar with the way to free delivery is now on a PC too.
- **"Back" on a phone** closes the open panel and stays in the shop.
- **Shorter page:** offers are one line that slides, *All (n)* jumps to the list, sold-out vegetables come last.
- **Links with a picture** in WhatsApp and other apps, and a `robots.txt` that keeps the pages behind the login out of
  search engines.
- **For the owner to decide** (nothing built): which PIN codes we deliver to, an "our story" page with a real photo,
  delivery times, a weekly basket, cut vegetables, "tell me when it is back".

## Phase 18 — Open points ✅ live

The points that were left on 27 December 2026. No price, cash, refund or stock rule changed. Database: `V32` (a column for
the new number and the table `stored_photos`).

- **A new phone number, without paid SMS.** A customer, worker or rider types the new number and the password. The owner
  sees it under *Customer help → Codes to send*, makes a code and sends it to **the new number** on WhatsApp. The code
  works 30 minutes and five tries, and cannot be used for a password. The person may close the page and type it later.
  Afterwards the number counts as checked, and old logins stop. The owner changes the own number with the password only.
- **Photos stay.** Photos of a problem and of the delivered bag are kept in the database now, so a restart does not lose
  them. The website makes each one smaller than 0.5 MB. Photos in the database still open if we ever use cloud storage.
- **A photo of the bag:** riders have a new button for it in *Mark Delivered*. It is optional and never holds up a delivery.
  The shop opens it on the delivery board with *See photo*. The server could do this before, but no button existed.
- **Mandi prices** compare with APMC Pune first, and the assistant does too. Before it was the average of all markets. When
  Pune has no prices that day, the page says so and shows the average.
- **An empty cart shows the dishes of the day,** for guests too.
- **Tidy:** about 1,500 unused lines of website code and texts are gone (#76). The health card says in words where photos
  are kept.

## Phase 19 — Easier every day ✅ live

No price, cash, refund or stock rule changed; no database change. First part (four fixes, dish photos, list board):

- **Cancelled purchases no longer count.** They were still in the suggested price, in the average costs of the reports, in
  the list of batches and in the real wastage. Now only purchases that really arrived count.
- **"Not allowed" helps on:** the page names the login you are using and has *Log in with another account*, which brings you
  to the page you wanted.
- **No dead ends:** the form for checking an e-mail address is gone from *My profile*. The app sends no e-mails, so its code
  could never come.
- **An alert when a customer needs a code:** phones with *Turn on alerts* ring when somebody asks for a password code or a
  new number. The button is on the *Customer help* page too.
- **Real photos of the dishes:** 25 of 29 dishes show a real photo (free licences, named under *Photo credits*), and their
  vegetables slide past below it. Upvas, bhogi, shepu and math keep the drawing of the basket until we have a photo.
- **Today's rates inside the shopping list:** tap a vegetable and it is written into the list; tap again for more, minus
  takes one away. Writing by hand works as before, and only matching vegetables are shown while typing.

Second part (prices and stock made easy, an AI you can see, order journey checked):

- **New page "Prices & stock"** (menu "Today"), four ways for each job: say it, type or paste it, tap it on the board, or
  let the AI fill it in. Everything lands on one list with the old and the new number and a warning when a price is below
  the cost or very different. Only *Save* changes something, and prices have *Undo*. New stock is saved as one purchase, with
  the usual supplier and the last rate filled in. Staff see only *Add stock*. The older pages are still there.
- **Our own rules read the words**, not the AI: names in three languages, spoken numbers ("साडे बारा"), units and rates, and
  sacks ("कांद्याची 3 पोती, प्रत्येकी 50 किलो" is 150 kg; without "each" the page asks instead of guessing). The
  AI is asked only on a press, when the rules did not understand. A request such as "all of them ₹5 dearer" or "tomato 5 %
  less" is never taken for a price of ₹5.
- **The assistant fills in lists:** "make all leafy vegetables ₹2 dearer" or "50 kg onions came at ₹18" gives a ready list to
  check and save. New tool `prepare_prices`; `prepare_purchase` takes a list too. The window greets by name, listens, and
  writes its answers out.
- **A talking vegetable:** shortly after opening the staff app one vegetable stands up, waves, and says what is wrong with
  its own price or stock, with one tap to put it right or to ask the AI. It comes once, never where people bill, count or
  type, and stays away for the day after the cross. Then it hops into the *Ask AI* button, which shines until it was used.
- **The order journey was walked through** with the real server and all four roles, 158 checks. Put right: open order pages
  follow every delivery step by themselves; a running order shows at the top of the shop; riders get an alert for a new
  delivery (*Turn on alerts* in their profile); cancelled counter bills are not counted as bills; "slow movers" leaves out what
  arrived today.

Went live with phase 20: the *Users* page says in the owner's language why a number cannot be used (it
now shares the form of the account page, which also keeps the profile picture), and a phone number no longer runs into the
call button on a PC.

## Phase 20 — TazaTokri Chef ✅ live

The owner's wishes of 28 December 2026. New table `chef_recipes` (`V33`); no price, cash, refund or stock rule changed.

- **TazaTokri Chef** helps a customer cook. Somebody picks one of 42 dishes, says for how many people and how much, and gets
  the vegetables, what else is needed from the kitchen, the steps, a tip and what to serve with it. *Start cooking* shows one
  step at a time in big letters, reads it aloud, and its timers ring even when the customer goes on shopping.
- **Our own recipe book** (`backend/src/main/resources/chef/recipe-book.json`, three languages) is the base. Google's AI writes
  a recipe again for this family: people, spicy or mild, without onion and garlic, in a hurry. It gets only the dish and
  these choices, nothing a customer typed and nothing about them (see RULES §3). The server checks the answer and keeps it in
  `chef_recipes`, so the same wish costs nothing next time. Without the AI, or after 25 seconds, our own recipe is shown.
- **Dish cards that look tempting:** the photo fills the card, steam rises, and the vegetables hop into the dish. 38 of 42
  dishes have a photo (free licences, named at `/photo-credits`).
- **A better dish window:** the vegetables stand in front of the dish and jump in. Every vegetable has − and +, *Do you need
  these too?* shows photos to tap, and *More vegetables* adds any other one from the shop.
- **Healthy Tokri:** a corner of its own for sprouts, salads, soups, juices and steamed dishes. Four sprouts are new in the
  catalog (moong, matki, chana, mixed). Customers see them after the owner adds them and sets price and stock.
- **The tomato at the bottom right** opens *TazaTokri AI* for the owner and staff, and *TazaTokri Chef* for customers. It
  stands on top of every bar, gets small while somebody reads, shows the kitchen clock while it runs, and leaves while a bill
  is open at the counter.
- **Other scroll signs:** a carrot as the scroll bar of the shop, a tomato or lemon that rolls along under every shelf, big
  arrows on a PC, and a carrot that points down when a window has more below.
- **Put right at the counter:** on a PC the button that removes one vegetable from the bill was cut off, and on a small
  laptop the weight keypad too.

Seen on the live app after the release: Google wrote good recipes in all three languages within 5 to 9 seconds. When its free
service was too busy, customers got our own recipe after 25 seconds, as planned.

Live since release 94: the Chef's window waits for the vegetables before it says what cannot be cooked today, and a word
that Google broke (two vowel signs in a row, "पोिी") is never shown, also not from a recipe that was kept before.

Still without a photo, because no free one fits: `upvas`, `bhogi`, `shepu`, `math`, and raw matki sprouts. Our own basket or
drawing stands there.

## Phase 21 — Classic look ✅ live

The owner's wishes of 28 December 2026, evening. No price, cash, refund, delivery or stock rule changed; no database change.

- **New colours for every page.** Light is ivory, bottle green and gold; dark is warm charcoal and gold. Headings of the shop
  and of staff pages use the serif letter. Every pair of text and ground has a contrast of 4.5 or more. Gold is only for
  lines and signs, never for text on a light ground. The colours are all in `frontend/src/styles/globals.css`.
- **Shop banner** in deep green with a golden sign: "Free delivery from ₹300". The amount comes from the shop settings.
- **Vegetable cards** are bigger, with the price always in the same place and "20% cheaper" instead of "Cheaper now".
- **Catalog** as classic cards, and wooden frames around the blackboards.
- **Stock on the same tap as the price** (*Prices & stock*): *In the shop now*, with *Sold out*, −1, +1, +5 and +10. It is
  saved like a daily stock count of the owner, so it stands in the stock history. *Undo* puts only the difference back, so
  what was sold in between stays sold.
- **88 dishes** (46 new) with recipes in three languages; 59 are Maharashtrian, in a group of their own in the Chef. 31 are
  healthy ones for the Healthy Tokri.

- **Photos:** 55 of the 88 dishes have one, 17 of them new, with free licences, named at `/photo-credits`. The other 33 show our
  own basket: only a photo that surely shows the dish is used. The list is in `frontend/docs/IMAGES.md`.
- **Fixed:** the grey boxes on the Purchases page no longer stay when the totals cannot be loaded.

## Phase 22 — Final polish ✅ live

The owner's wishes of 29 December 2026. No price, cash, refund, delivery or stock rule changed; no database change.

- **The scooter rides** along its own road across the whole golden "Free delivery" sign. With "reduce motion" it stands still.
- **Catalog in chapters:** one for each category, "Not sold yet" at the end, and every filter says how many there are. A tap on
  the stock number opens price and stock of that vegetable, with the keys ready (owner only).
- **When it comes:** banner, cart, checkout and store settings now say the same. With a last order time of 00:00 every order
  comes the next day, so the app says "Order now, and it comes tomorrow", and the settings page warns the owner.
- **Everyday words** in three languages on cash closing, riders, demand and store settings ("Should be in the drawer",
  "Will run out soon"). The help texts name the new buttons.
- **Small things:** photos of the vegetables on finished orders, a wider supplier box on a new purchase, "₹15" instead of
  "₹15.00" on the price signs, and the login pages in the same ivory as the shop.

## Phase 23 — Fair prices and delivery times ✅ live

Asked for by the owner on 29 December 2026. Adds migration `V34` (two new tables, two new columns on `orders`).

- [x] **Suggested prices were too low.** Cabbage at ₹8.17 wholesale gave ₹10: nothing for transport, bags and rent. Now a
      suggestion is not below what the city pays: (wholesale + ₹10 for each kg) with usual wastage and margin
      (`app.pricing.shop-cost-per-kg`). Cabbage gives ₹24.
- [x] **City prices** (third tab of Prices & stock, owner only): say, type or tap what other shops ask. It counts for 7 days
      and goes before the estimate, also for bunches and pieces. No office publishes daily selling prices for Pune: the
      government page needs a CAPTCHA, and the Horticulture Board leaves Pune empty.
- [x] Warnings for a price far below the city and for a bunch or piece that costs as much as a kilo. "Fill in the
      suggested prices" leaves out big changes; they are looked at one by one.
- [x] One suggestion in the whole app: the price list used another sum and now opens the same page.
- [x] **Two delivery rounds**, 8 to 11 am and 5 to 8 pm, with an own card in Store Settings. The customer sees the day and
      the hours in the shop, the cart, at checkout, on the order and on the receipt. An order keeps what it was promised.
- [x] Staff: Today and Tomorrow on one tap (orders for tomorrow morning were easy to miss), packing and lists by round,
      a round filter on the delivery board. Riders: the earliest round first.
- [x] Owner: "Your day, step by step" on the dashboard, and on a phone the numbers for later are folded.
- [x] Bill photo reading switched on (`BILL_PHOTOS_ENABLED`), asked for by the owner. Not tried yet with a real bill.
- [ ] Owner: set the last order time to 16:00 (now 19:00, after the evening round has started).

## Phase 24 — No order gets lost ✅ live

Asked for by the owner on 29 December 2026: an order was paid online, but staff and rider did not see it. No price, cash,
refund or stock rule changed; no database change.

- [x] **Cause:** the customer's phone never reported the payment (the payment app opens on top and the shop page can be
      closed meanwhile), so the order waited about 18 minutes as "not paid". It was also for tomorrow, while the staff
      pages opened on today.
- [x] **The server asks Razorpay itself** (`PaymentCheckService`): every 10 seconds while the customer's order page is
      open, and in the job that runs every minute. Also before a customer cancels, and before an unpaid order expires.
- [x] A paid order is no longer cancelled when the first try failed and the second one worked.
- [x] **"To do" list** on Orders and on the delivery board: every open order, whatever its day, the earliest first. Cards
      show "Tomorrow" or a red "Late". The number in the menu counts orders up to tomorrow.
- [x] After packing the app asks at once who delivers it: riders as big buttons, chosen already when there is only one.
- [x] The rider's page announces a new delivery, and repairs its live line after a change from Wi-Fi to mobile data.
- [x] One browser holds one login: when another account logs in in a second tab, the first tab changes too and says so.
- [x] **A bar at the bottom of the phone for every role**, like the big shopping and rider apps (`BottomBar.tsx`). Owner:
      Today, Orders, Sell, Prices, Menu. Staff: Orders, Riders, Sell, Stock, Menu. Rider: Deliveries, My day, Profile.
      Customer: Shop, Buy again, Cart, My Orders, Account. A number shows what waits. Computers keep the side menu.
- [x] **Buy again:** everything this customer bought before and that is in stock today, with one tap.
- [x] **My day** is the rider's own page on a phone: the cash to hand over and the finished deliveries.
- [x] Pressing the app's icon for long opens *My orders* or *Cart*.
- [x] The website's files can no longer wait for each other in a circle (blank page); the build stops if they would.
- [ ] Owner: set the Razorpay webhook ([DEPLOYMENT.md](DEPLOYMENT.md)), so that Razorpay reports payments by itself too.

## Phase 25 — Easy orders and better photos ✅ live

- **Orders keep their place.** By delivery time, and first come, first served where two are equal. Confirming or packing
  an order never moves it. Finished ones stand at the end.
- **Find them with one tap:** a day (To do, Today, Tomorrow, Yesterday or any date) and the next step (To confirm, To pack,
  Packed, On the way). Steps that wait for the shop are yellow. "To do" has a heading for every day, late ones in red.
- **Sort** by delivery time, oldest first or newest first. The device remembers it; day and step stand in the address, so
  going back keeps them.
- The talking vegetable no longer comes on the Orders page, where its bubble covered an order.
- **Photos:** 17 dishes (6 had none before), 6 vegetables, the empty cart and the customer's empty order list have better
  real photos from Unsplash, with their photographers on `/photo-credits`. 61 of 88 dishes now have a photo. The first 36
  vegetables still show computer-made pictures; photos from the shop itself would be best.
- No change to the server or the database.

## Phase 26 — Your own photo of the day ✅ live

Asked for by the owner on 30 December 2026. New tables `vegetable_photos` (`V35`) and `dish_photos`
(`V36`); no price, cash or stock rule changed.

- **Products › Photos:** "Camera" and "Gallery" on every vegetable; on a PC one button, "New photo". Move the photo until
  the vegetable fills the square, save, and customers see it at once. A new photo takes the place of the last one, so it
  can be done every day. The chip "Photo of today" shows which ones are done.
- The page of a single vegetable (pencil) has the same buttons; staff use it there. "Remove own photo" brings back the photo
  from before.
- **In the shop** a photo taken today has the sign "Today's photo". An open shop page asks for new photos, prices and stock
  every two minutes.
- The phone makes the photo small (about 80 KB) and removes the hidden place and time. It is kept in the database, because the
  server's own disk is emptied at every start. Every photo has a new address, so no phone shows an old one.
- When an own photo does not load, our standard photo shows instead of a drawing.
- **Dishes too:** Products › Photos has two parts, *Vegetables* and *Dishes*, with the same buttons. Only the owner changes
  photos of dishes. An own photo shows on the card, in the window of the dish and in the recipe.
- **All present photos stay** until the owner changes one (owner's decision, 30 December 2026).

## Phase 27 — End-to-end review ✅ live

Asked for by the owner on 1 January 2027. No price, cash, refund or stock rule changed; no database change.

**Server**

- **An order is paid once.** When the money of an order already arrived, a second online payment for it goes back to the
  customer, and a late "failed" message can no longer turn a paid order into an unpaid one.
- **A refund that keeps failing no longer stops the rider** from finishing the delivery. It stays on the owner's list.
- **Cancelling a packed order** also takes it off the rider's list.
- **Two taps on "Cancel" of a purchase** take the stock out once.
- **Login and request limits** count the visitor's real address ([ENVIRONMENT.md](ENVIRONMENT.md#2-database--runtime)).

**Website**

- **Messages of the server are in the reader's language.** About 60 stood in English for everyone, also "wrong phone or
  password". `src/lib/serverWords.ts` knows each sentence and its text in `server.*`. A new message of the server needs a line
  there.
- **Without internet** a strip says so, and "Save" or "Place order" answers at once instead of waiting silently. Counter
  sales and the rider's page keep their own offline way.
- **Ten more dishes have a real photo** (71 of 88). For the other 17 no free photo was found that surely shows the dish; the
  basket stands there until the owner takes one. The list is in `frontend/docs/IMAGES.md`.

## Phase 28 — Delivery code made easy ✅ live

Riders waited for a code that was never sent: there is no paid SMS, and the customer had to find a button.

- **Customer**: once the rider starts, the code stands on the order page by itself in big numbers. Opening the page again,
  or on a second phone, shows the same code until it runs out (30 minutes); "Get a new code" makes another. The phone
  alert, the WhatsApp text and the strip at the top of the shop say where the code is.
- **Rider**: the "Send 6-Digit OTP" button is gone, as it sent nothing. Two steps say what to tell the customer, the
  sixth digit checks the code, and one button calls the shop.
- **Shop**: "Approve without code" is also on the order in the order list, with four ready reasons to tap. An order the
  rider has not started says so.
- The rule is the same: a delivery needs the customer's code or the shop's approval, and riders cannot approve their own.
- Only the hash of a code is stored. The server works the customer's code out again from its secret. No migration.

## Phase 29 — A new look, "Fresh Market" ✅ live

The owner asked for a completely new look with the best of shadcn/ui, Material UI, HeroUI, Ant Design and Radix UI.
The app already stands on shadcn/ui and Radix UI. Adding the other three would make every page much heavier on mobile
internet and look like three apps, so their best ideas are built in our own style. No new library.

- **Colours**: white cards on a pale leaf green, a strong fresh green, sun yellow for the step that matters most, tomato
  red for what went wrong. Dark mode is deep green instead of brown. All of it stands in `globals.css`.
- **Letters**: headings in Baloo 2, which draws English, Marathi and Hindi in one hand.
- **Frame**: deep green top bar and side menu (`dark on-green`), a floating bar at the bottom of every phone, and the
  language as one short list on a phone.
- **Parts**: round buttons and chips, cards with a soft shadow instead of a border, bigger numbers, a yellow checkout button.
- **Vegetables are found by typing** (`VegetableSelect`) in six places where there was a long list: in all three languages,
  with the photo and the stock.
- **Our own calendar** (`DatePicker`, `DateRangePicker`) in the chosen language: one tap for the day before or after, and
  a period in two taps.
- **Undo** in the cart after a vegetable was taken out.
- Prices, orders, money rules and the server are the same. No migration.

## Phase 30 — Our own brand, "Sheti to ghar"

The owner wants an app that looks like no other: one that reminds people of their village, their fields and their
childhood. Prices, orders, cash and stock rules are the same. Migration `V37`.

- **The brand**: peacock blue, rani pink and zari gold, as in a Paithani sari, with its woven border on every top bar.
  Warli drawings tell the way from the field (*sheti*) to the home (*ghar*). Headings in Rozha One, which draws English,
  Marathi and Hindi like an old shop board. New app icon and a new picture for shared links.
- **The tokri** instead of a cart: a cane basket that fills with the vegetables the customer chose. Prices stand on gold
  tags, and the vegetables lie as on a stall.
- **Sheti to ghar** in the shop: five steps from the field to the home. The owner can write down the village or market a
  vegetable came from (*Catalog → Edit*). Customers see it for 7 days, and only when it was written down.
- **Season and festivals**: a shelf with what grows now in Maharashtra and is in stock; on a festival the shop
  gets flowers and a greeting. The dates are those of the server's calendar; a test compares them.
- **Easier for everybody**: larger text with one switch, three tips on the first day for staff and riders, the owner's
  own quick buttons on the dashboard, and the day and time in big letters after ordering.
- **The assistant suggests what to ask next**: two or three questions under every answer, each one tap. The AI writes them
  in the same call as the answer, so they cost nothing of the free limit.
- **Who changed what**: *Store Settings* shows the last changes of the shop's settings: who, when, from what to what.
- **Honest words**: nothing the shop cannot prove. "Picked this morning", "directly from farmers" are gone.
- **Safety**: the database is copied three times a day instead of once, photos of deliveries and complaints once a week
  ([BACKUPS.md](BACKUPS.md)); the journeys of customer, counter and rider are also tried in Safari, as on an iPhone. Nine
  parts of Radix UI that nothing used are gone.
- Not built: swiping order cards. One wrong swipe could change a real order, and the cards already have one button for
  the next step.

## Phase 31 — Very fresh colours and many more dishes

The owner asked for a very fresh colour combination, many more dishes, better pictures and a written plan, all on free
plans. Prices, orders, cash and stock rules are the same. No database change.

- **Colours**: young leaf green on the bars, methi green on the buttons, haldi yellow for prices, rani pink for the one
  step that matters most. They replace the peacock blue of phase 30; the woven border, the Warli drawings and the tokri
  stay. Day and night. A test checks that every pair of colours can be read.
- **45 more dishes, 133 now**, each with our own recipe in English, Marathi and Hindi: paneer dishes, chole, rajma, akkha
  masoor, undhiyu, samosa, vada pav, pani puri, dosa, paratha, biryani, khichdi, ukadiche modak, raw mango pickle and
  more. 70 belong to Maharashtra. Modak comes up for Ganesh Chaturthi.
- **Pictures**: 41 more dishes have a real photo with a free licence, now 112 of 133. For the other 21 no free photo was
  found that surely shows the dish without meat or egg; they show our own tokri until the shop takes one. The catalog's
  double beans have a clearer photo. Every photographer is named on `/photo-credits`.
- **Times are Indian times on every phone.** A phone set to another country showed every order time some hours off, since
  the server sends Indian time without saying so. Found because GitHub's computers run on world time.
- **[PLAN.md](PLAN.md)** is new: why people would order from us, what the free plans allow, and the next steps.

## Small helps for customers ✅

Two wishes after phase 13. No price, cash, refund or stock rule changed; no database change.

- **"If a vegetable runs out" is asked in the cart**, with the same three choices and the same words as at checkout. The
  answer stays with the cart, and checkout then shows only the answer, with *Change*. Anyone who did not choose in the
  cart is still asked at checkout. Without any choice the vegetable is left out, as before.
- **Search in *My Orders*:** a vegetable in English, Marathi or Hindi (everyday words and small spelling mistakes too) or
  an order number. The server looks through all orders of that customer, also the ones not on the screen yet, and never
  through somebody else's. The vegetable that was looked for stands first on the card.
- **One word list for both:** the server learned about 50 everyday words that only the shop's search knew ("मिरच्या",
  "band gobhi"). Pasted shopping lists and spoken bills understand them now too.

## Release history (recent)

| Release PR | Live commit | What went out |
| --- | --- | --- |
| #120 (2 Jan 2027) | `b90ec04` | Phase 29: the new look "Fresh Market", vegetables found by typing, own calendar, Undo in the cart. Website only, no migration. Backup #42 before it; the vegetable list and prices were the same after it, and the server answered all the time. |
| #117 | `872b646` | Phase 28: the delivery code shows by itself, clear steps for the rider, one-tap approval for the shop (#116); documents (#115); no migration |
| #114 | `02d340c` | Phase 27: an order is paid once, safer cancels and login limits, server messages in three languages, clear words without internet, ten more dish photos (#113); documents (#112); no migration |
| #107 | `be2b883` | Phase 25: orders in one steady order, by day, next step and sorting; better real photos (#106); documents (#105); no migration |
| #111 | `484c77d` | Phase 26: the owner's own photos of vegetables (#109) and dishes (#110), from the camera or the gallery; documents (#108); migrations `V35`, `V36` |
| #104 | `9f3d2b7` | Phase 24: paid orders reach staff and riders at once, "To do" lists, a bottom bar for every role, "Buy again" (#103); documents (#102); no migration |
| #101 | `8a142ae` | Phase 23: suggested prices follow the city, two delivery rounds, the day step by step, Today and Tomorrow for staff (#100); documents (#98, #99); bill photos switched on; `V34` |
| #96 | `22d090d` | Phase 22: a scooter that rides, a catalog in chapters, one text for the delivery day, everyday words on the money pages (#95); no database change |
| #94 | `9a47fbe` | Phase 21: classic look in light and dark, stock on the price page, 88 dishes with 17 new photos (#93); the Chef waits for the vegetables (#92) |
| #91 | `2f879cb` | Phase 20: TazaTokri Chef, tempting dish cards and dish window, Healthy Tokri with sprouts, a tomato for the AI, other scroll signs (#90); Users page in the owner's language (#89); `V33` |
| #88 | `1a92071` | Phase 19: prices and stock by voice, typing, tapping or AI, the talking vegetable, order pages that follow by themselves, rider alerts (#87); cancelled purchases left out of prices and reports, dish photos, today's rates in the shopping list (#86); no database change |
| #84 | `3611095` | Phase 18: new phone number without SMS, photos kept in the database, APMC Pune first, dishes in the empty cart (#83), unused website code removed (#76); `V32` |
| #82 | `6fe52c4` | Phase 17: dishes that fill the cart, vegetable details, price per kilo, a cart that helps, links with a picture (#81); no database change |
| #80 | `832cad4` | Phase 16: vegetables that greet, rate board to scroll, own profile photo, lighter photos (#79); `V31` |
| #78 | `d48716d` | Server stays within 512 MB, fewer questions to the database (#77); no database change |
| #74 | `52e6860` | Phase 14: greeting, profiles, team page, waiting work, cheaper now, small screens (#72); run-out choice in the cart and search in My Orders (#73); `V30` |
| #71 | `fcf00fd` | Phase 13: section colours, greeting, rate board, 76 vegetables, last labels in three languages (#70); no database change |
| #69 | `9da3f00` | Backend build uses Google's copy when Maven Central refuses Render (#68); this finished release #67 |
| #67 | `6b5e6b9` | Phases 7 to 12 (#61–#66); `V25`–`V29`. Website live at once, backend with #69 |
| #60 | `fd0499c` | Daily price suggestions (#59) and the assistant's market fix; `V24` |
| #58 | `38c3d13` | Screen and speed round (#56) and AI helpers (#57); `V23` |
| #55 | `ddfbaf4` | Assistant's free-limit fix (#54) |
| #53 | `f99b6e2` | Mandi spellings matched to our vegetable names (#52) |
| #50 | `50526f2` | Assistant: 60 s time limit, no cut-off answers (#49) |
| #48 | `2a846b0` | Assistant for owner and staff only (free tier); JJWT scan exception with proof test (#47) |
| #46 | `2701332` | Phase 5: missed sales, slow movers, bought together, quiet regulars, trending, mandi prices, AI assistant (#40–#45); `V20`–`V22` |
| #39 | `7ca6c06` | Project docs (#38) |
| #37 | `0f8062e` | Responsive sweep (#36) |
| #35 | `e8a8e24` | npm audit fix, log clean-up (#33, #34) |
| #32 | `cf24a4d` | Spring Boot 4.1.3 security fix, CI retry (#30, #31) |
| #29 | `620901e` | Phase 4 (#25–#28) |
| #24 | `5dcdbc0` | Dark mode button on phones (#23) |
| #22 | `4911495` | Phase 3 (#18–#21) |
