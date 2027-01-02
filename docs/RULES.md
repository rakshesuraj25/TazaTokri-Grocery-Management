# Rules

How we build and release TazaTokri. These rules protect a real shop: money, stock and customer data.
Everyone follows them ([AGENTS.md](../AGENTS.md) points here).

## 1. Safety rules (never break these)

| Rule | Why |
| --- | --- |
| Never push straight to `qa-tidb` | Every push to `qa-tidb` goes live in a few minutes |
| Release only through a pull request `main` → `qa-tidb`, after its checks pass, with the owner's yes | Releases restart the backend; the counter is offline for about 5 minutes |
| Release after the shop closes, unless the owner says otherwise | Same reason |
| Never edit a Flyway migration that already ran (`V1` … `V36` on the live database) | TiDB refuses to start if a ran migration changes; add a new one with the next free number instead |
| No destructive database commands (`DROP`, `TRUNCATE`, mass `DELETE`) | There is one copy of the live data; backups are a last resort |
| Never commit secrets (`.env`, passwords, API keys, tokens) | The repository is on GitHub |
| Never print secrets in logs, screenshots or reports | Logs are kept on Render |
| No real customer data in tests, screenshots or examples | Use made-up names and phone numbers |
| Business rules change only after the owner agrees | Prices, cash, refunds and stock decide real money |

## 2. Branches and pull requests

```text
feature branch  ──PR──▶  main  ──release PR──▶  qa-tidb (live)
```

1. Start every change on a new branch from the latest `main`. Name it after the change, e.g. `cart-names`.
2. Open a pull request into `main`. Its description says **what changed, why, how it was tested**.
3. Merge only when all checks are green. Read the failing check's log before re-running it.
4. Delete the branch after merging.
5. To release, open a pull request from `main` into `qa-tidb`, wait for its checks, merge, then follow
   [DEPLOYMENT.md](DEPLOYMENT.md) to confirm the live app.

Commit messages use the [Conventional Commits](https://www.conventionalcommits.org) style:
`feat:`, `fix:`, `chore:`, `ci:`, `docs:`, `test:`, with a body that explains why.

## 3. Architecture

- **One backend (modular monolith).** One Java package per business area under
  `backend/src/main/java/com/tazatokri/` (`order`, `sales`, `inventory`, …). No microservices.
- **One frontend.** One folder per business area under `frontend/src/features/`, each with
  `api.ts`, `hooks.ts`, `types.ts`, `components/` and `pages/`.
- **No new libraries or services** without a reason the owner agrees with. Fewer parts are easier to run
  for one shop.
- **AI only within these limits** (owner decisions, 23, 24 and 28 Dec 2026). The assistant uses Google Gemini's
  **free tier**, where Google may use what is sent to improve its products. So it is for the **owner and staff
  only** (`ASSISTANT_ROLES=OWNER,STAFF`) and may send only shop numbers: sales, profit, wastage, stock, prices,
  mandi rates, supplier names and order numbers. **Never customer data** (names, orders, phone numbers,
  addresses), passwords or payment details. The customer and rider assistants stay off unless the owner moves
  to the paid tier and agrees again. The AI only reads through fixed tools that check the user's role; it
  cannot change prices, stock, cash or orders. It has daily limits and an off switch, and every question is
  logged with numbers and e-mails hidden. It may fill in a purchase form or a list of new prices, but only a
  person can save them.
  Our own shop guide may be sent too, so it can answer "how do I" questions.
  **TazaTokri Chef is the one AI for customers** (28 Dec 2026). Google gets only the dish, the size of the family
  (2, 4, 8 or 12), how spicy, with or without onion and garlic, in a hurry or not, and the language: all chosen
  from our own lists, never something a customer typed, and nothing about who asks. It rewrites a recipe from our own
  book (`chef/recipe-book.json`). The server checks the answer and keeps it for the next family; when anything is
  wrong or slow, the customer gets our own recipe. `CHEF_ENABLED=false` switches the AI part off.
  **Customers' lists are read by our own word matcher only and never sent out**; a test checks this.
  **Bill photos have their own switch** (`BILL_PHOTOS_ENABLED`, on since 29 Dec 2026): the app cuts the photo to the item lines,
  and names, phone numbers and bank details must stay outside the box. Pasted bill lines stay in the app.
  Price suggestions: the app works out the price; the AI may move it by up to 15%, never below cost, and only
  the owner can apply it. A suggestion is not below what the city pays (29 Dec 2026): what the owner saw in other shops
  in the last 7 days, or else (wholesale price + ₹10 for each kg) with 5% wastage and 20% margin.
  **Speaking instead of typing** (owner and staff) uses the speech service of the phone or browser, after a press
  on the microphone. The app gets only the words, and reads prices and amounts from them with our own rules.
  Numbers the AI puts in the morning message must exist in our own data, or the sentence is not shown. The smart features (buy list, day summary, list-to-cart) still use
  fixed rules on our own data.

## 4. Backend code

- Controllers stay thin: check the role with `@PreAuthorize`, validate input, call a service.
- Services hold the business rules and run in a transaction when they change data.
- Money uses `BigDecimal`, never `double`. Quantities use `BigDecimal` with their unit.
- Dates and times use India time (`Asia/Kolkata`).
- Every endpoint that changes money or stock gets a test.
- Database changes go in a new Flyway file: `V<next>__short_description.sql`.

## 5. Frontend code

- **React owns the page.** We do not use jQuery or touch the DOM directly: React would overwrite those
  changes, and jQuery would add 30 KB for things React already does. Use React state, `useRef` for focus
  and scrolling, and TanStack Query for server data.
- TypeScript strict mode; no `any` unless a comment explains why.
- A photo that a person chooses goes through `lib/cropPhoto.ts` before it is sent. It becomes small, and the place and time
  that a phone hides in it are gone.
- Server calls go through `src/lib/api.ts` and a hook in the feature's `hooks.ts`.
- Every piece of text a user sees comes from `src/i18n/locales/{en,mr,hi}.json`, and all three files get
  the new key in the same change. Marathi and Hindi use everyday shop words.
- Customer prices show whole rupees (`₹15`); bills, receipts, reports and cash closing show paise
  (`₹15.00`). Use `MoneyDisplay` / `PriceTag`, never hand-formatted numbers.
- Import `z` from `@/lib/zod`, not from `zod` (ESLint checks this).
- Lists that can grow long never draw everything at once: `useShowMore` or `useInfiniteQuery` + `nextPageOf`,
  with `<LoadMore>` at the end.
- Units are translated (`kg`, `जुडी`, `नग`), never raw codes like `BUNCH`.
- A new message of the server to people also gets a line in `src/lib/serverWords.ts` and its text in all three files.

## 6. Responsive UI

Every screen must work on all of these, in English, Marathi and Hindi:

| Device | Width to check | Tailwind prefix from |
| --- | --- | --- |
| Small phone | 360 px | (none) |
| Large phone | 390–430 px | (none) |
| Tablet | 768 px | `sm:` 640, `md:` 768 |
| Small laptop / tablet sideways | 1024 px | `lg:` 1024 |
| Laptop / PC | 1280 px and up | `xl:` 1280 |

- Design for the phone first, then add `sm:` / `lg:` / `xl:` for bigger screens.
- **No page may scroll sideways.** Wide tables sit in `DataTable` (it scrolls inside its own card).
- Build a page from `PageShell`, `PageHeader`, `StatGrid` and `StickyBar` (search and filters). The window is the
  only thing that scrolls up and down; use `<DataTable stacked>` for a table that becomes a list on phones.
- A responsive grid always names its phone column: `grid grid-cols-1 lg:grid-cols-2`, not
  `grid lg:grid-cols-2`. Without `grid-cols-1` a wide table stretches the whole page.
- Text never hides behind buttons: let names wrap (`line-clamp-2 break-words`) instead of cutting them
  to a few letters.
- Buttons and links people tap are at least 44 × 44 px (`touch-target`).
- Dark mode works on every screen (`ThemeSwitcher`).
- All colours, shadows and letters come from `globals.css`; never write a colour in a page. Young leaf
  green (`on-leaf`) is for the bars, methi green for buttons, haldi yellow for prices, and rani pink (`variant="rani"`)
  only for the one step that matters most. `colours.test.ts` checks that every pair can be read, by day and at night.
- Our own signs: the woven border (`Zari`), the Warli drawings (`WarliScene`, `WarliStep`) and the tokri. Customers read
  "tokri", never "cart".
- Say only what the shop can prove. No "picked this morning", no "directly from farmers", no invented village, farmer or
  family story. Where a vegetable came from is shown only when the shop wrote it down.
- To choose a vegetable use `VegetableSelect`, for a day `DatePicker`, for a period `DateRangePicker`.
- Each part of the staff menu has one colour (`staffNav.ts`, `data-tone`). Use `bg-tone`, `bg-tone-light` and
  `text-tone-ink` instead of picking a new colour, so a page always matches its part of the menu.
- Movement is short, helps to understand what happened, and stops for `prefers-reduced-motion`.
- A photo that is not ours needs a free licence, a row in `frontend/docs/IMAGES.md` and a credit in
  `features/legal/photoCredits.ts` (a test compares the two).

## 7. Definition of done

A task is done only when all of these are true:

- [ ] It does what was agreed, and nothing else changed by accident
- [ ] Checks in [TESTING.md](TESTING.md) pass, locally and on GitHub
- [ ] Screens checked at 360, 768 and 1280 px in all three languages (if the UI changed)
- [ ] New text exists in `en`, `mr` and `hi`
- [ ] [PROGRESS.md](PROGRESS.md) updated
