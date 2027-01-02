# Plan: from the app to the market

What we do next, in which order, and who does it. Finished work moves to [PROGRESS.md](PROGRESS.md).
**Last updated:** 3 January 2027

**Owner's decision, 3 January 2027: for now we use free plans only.** Nothing in this plan costs money, except the list at
the end, which waits for a separate yes.

The plan for phases 7 to 12 is finished. What came out of it is in [PROGRESS.md](PROGRESS.md).

## 1. What we want

> The shop of our own family, on the phone: you see what is fresh, you know who packs it, and it reminds you of the
> sheti and the ghar.

**Why a customer should order from us**

| Reason | Why it is strong |
| --- | --- |
| **Freshness you can see** | Photos of today, "Arrived today", and where a vegetable came from, when we wrote it down. Most people still trust the market more than an app, because there they can look |
| **People you know** | One family shop, one phone number, three languages. No unknown warehouse |
| **You pay for the real weight** | The bill follows the scale |
| **What shall I cook today?** | Dishes of Maharashtra put their vegetables in the tokri; the Chef gives the recipe |
| **Our own look** | Young leaf green, rani pink, haldi yellow, Warli drawings. No other shop looks like this |

**What we do not fight for:** delivery in 10 minutes and the lowest price. The big companies lose money on both.

**Honest words only.** We never write "from our farmer", "organic" or "picked today" unless it is true that day and
somebody in the shop wrote it down.

## 2. What is free, and how much of it we use

| Service | Free | We use | If it runs out |
| --- | --- | --- | --- |
| Render (server) | 750 hours a month, 512 MB memory | One server that never sleeps: at most 744 hours | The server stops until next month. So never start a second free server in this account |
| TiDB (database) | 5 GiB and 50 million request units a month | Small; check it once a month | New connections are refused until next month |
| Cloudflare Pages (website) | 500 builds a month, visitors without limit | A few builds a day at most | New versions wait; the shop stays open |
| GitHub | Checks of this open project are free; the private backups get about 2,000 minutes a month | Three backups a day: about 550 minutes | Backups stop. Then go back to one a day |
| Google Gemini (AI) | A number of questions a day, which Google can change | Owner, staff and the Chef | The app says so, and our own recipes and reports go on |
| Phone notifications | Free | New orders, order steps | |

Free limits were read on 3 January 2027. Google and the others can change them, so look again every three months.

## 3. The steps

### Step 1 — Fresh look and full kitchen (January 2027)

- [x] Our own brand: sheti to ghar, the tokri, Warli drawings (phase 30)
- [x] Three database backups a day; photos once a week
- [x] Very fresh colours, day and night
- [x] 45 more dishes (133 now), each with its own recipe in three languages
- [x] A real photo for as many dishes and vegetables as we can find with a free licence
- [ ] Release, after the owner's yes

### Step 2 — Open for real (20 customers)

The app is ready for this. These steps need people, not code.

| # | What | Who |
| --- | --- | --- |
| 1 | One complete order on real phones: customer orders, staff pack, rider delivers with the code | Owner, staff, rider |
| 2 | Practice day at the counter | Staff |
| 3 | Take photos of 10 vegetables in the morning: *Prices & stock → Photo* | Owner |
| 4 | Write down the village or market for 5 vegetables: *Catalog → Edit* | Owner |
| 5 | Set the last order time. Advice: 16:00, so the evening round can still leave | Owner |
| 6 | Invite 20 customers on WhatsApp | Owner |
| 7 | Ask each of them after two orders: what was easy, what was not? | Owner |

**Good enough to go on:** 50 online orders and 300 counter bills, and 12 of the 20 customers ordered again.

### Step 3 — A reason to come back (after the pilot)

| What | How | First agree on |
| --- | --- | --- |
| **"Not fresh? We take it back"** | One button on the delivered order, with a photo. The complaint page exists already | Until how many hours, for which amount, money or new vegetables |
| **Weekly tokri** | Already built: a customer can save a tokri and be reminded every day, week or two weeks. Next: offer it right after an order, so that people find it | Nothing is ever ordered without the customer's tap |
| **Festival tokri** | Haldi-kunku, Ganesh Chaturthi, Diwali: everything for the day in one tap | The list and the price |
| **Bring a neighbour** | Both get a small discount on the next order | The amount, and how often |

### Step 4 — A better shop behind the counter

| What | Why | First agree on |
| --- | --- | --- |
| **Udhaar book** | Regular customers pay later; today this is on paper | The limit per customer, who may allow it, when we remind them |
| **Expenses** | Rent, petrol and wages, so that the profit is the real profit | Which kinds, who may write them down |
| **Buying list on WhatsApp** | The app knows what runs low; one tap sends the list to the supplier | Nothing |

### Step 5 — More people find us, without paying

- **Google Business Profile**: free. Photos, opening times, link to the shop. Only the owner can confirm the address.
- **WhatsApp Status every morning** with the price poster from the app.
- **A printed sheet with a QR code** at the counter, in the bags and at the gates of housing societies.
- **WhatsApp groups of housing societies**: one message with today's prices, and only where the group allows it.
- **Ask for a review** after the third good order.

## 4. What only the owner can give

Nobody can invent these, and the app says nothing about them until they are here.

1. Three or four true sentences about the family and the shop: since when, who, where.
2. A photo of the shop and of the people who pack, if they agree.
3. Names and villages of farmers or traders you really buy from, if they agree.
4. The rules in the column "First agree on".

Never send passwords or keys in chat. You type them into the website yourself.

## 5. What can go wrong

| Risk | What we do |
| --- | --- |
| The free server is slow or stops | The uptime check warns. Counter bills also work without internet |
| More customers than the free plans can carry | We look at the limits every month, and decide before it gets full |
| A free plan is taken away | Everything is in our own code and in the backups, so we can move. We moved the database once already |
| Too many features, a confusing app | A new thing gets a place only when it takes work away from somebody |
| A promise the shop cannot keep | The owner agrees on every promise before it is written |
| Somebody else uses the name TazaTokri | Before printing bags: look it up in the [trade mark register](https://tmrsearch.ipindia.gov.in/). Not done yet |

## 6. Later, when the shop earns it

Not now. Each needs its own yes, and today's price first.

| What | What it changes | When it is worth it |
| --- | --- | --- |
| Own address (.in) | `tazatokri.in` instead of `pages.dev` | Before printing many bags |
| Server that is not free | More memory, no monthly limit of hours | More than about 50 orders a day |
| WhatsApp messages by the app itself | Order news without the owner's phone. Each message costs money | When sending by hand takes half an hour a day |
| Real online payment | Razorpay live, with its fee per payment | When customers ask for it |
| App in the Play Store | One payment to Google | After the first 100 regular customers |
