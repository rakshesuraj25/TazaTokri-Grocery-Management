# Testing

How we check a change before it goes live. Run the checks for the part you changed; GitHub runs all of
them again on every pull request, and that result decides whether a change may be merged.

## 1. Quick checks (run before every pull request)

Commands are for PowerShell.

**Frontend** (`frontend/`):

```powershell
npm run typecheck
```

```powershell
npm run lint
```

```powershell
npm test
```

```powershell
npm run build
```

**Backend** (`backend/`):

```powershell
./mvnw test
```

Tests that use a real database need MySQL 8.4 with the test databases and user that
[ci.yml](../.github/workflows/ci.yml) creates. Without them, run the plain unit tests only, for example:

```powershell
./mvnw test "-Dtest=CustomerListTests,DaySummaryTests" "-Dsurefire.failIfNoSpecifiedTests=false"
```

## 2. What GitHub runs

| Workflow | Job | What it checks |
| --- | --- | --- |
| TazaTokri Full-Stack CI | Frontend | Typecheck, lint, the 36 vegetable photos, unit tests (Vitest), production build, browser tests (Playwright) |
| TazaTokri Full-Stack CI | Backend | Compiles and runs every JUnit test against a fresh MySQL 8.4 |
| Dependency scan | Frontend production packages | `npm audit --omit=dev`, fails on high or critical |
| Dependency scan | Backend runtime libraries | Checks every runtime library against the OSV database, fails on high or critical |

A pull request into `main` shows 5 checks; a release pull request into `qa-tidb` shows 9.
**All must be green before merging.** If one fails, read its log first: a network blip (for example a
failed download) can be re-run; a real failure gets fixed.

## 3. Kinds of tests

| Kind | Where | Use it for |
| --- | --- | --- |
| Frontend unit and screen tests | `frontend/src/tests/*.test.tsx` (Vitest + Testing Library) | A component or page renders the right thing for given data, in each language |
| Browser tests | `frontend/tests/e2e/*.spec.ts` (Playwright, desktop and phone Chrome) | Whole journeys: customer order, staff packing, rider delivery |
| Backend tests | `backend/src/test/java/com/tazatokri/` (JUnit + Spring Boot) | Business rules, money, stock, security and database behaviour |

Write the test with the change. Every change to money, stock, refunds or permissions needs a backend test.
Test data is always made up: no real names or phone numbers.

## 4. Checking screens by eye (any UI change)

Run the app (see [README.md](../README.md)), then for each changed screen:

- [ ] 360 px (small phone), 768 px (tablet), 1024 px (small laptop) and 1280 px (PC)
- [ ] English, मराठी and हिंदी
- [ ] Light and dark mode
- [ ] Nothing scrolls sideways, no text hidden behind buttons, no names cut to a few letters
- [ ] Buttons are easy to tap on a phone
- [ ] Empty, loading and error states look right

In Chrome, open DevTools (F12), press Ctrl+Shift+M and pick the width at the top.

## 5. After a release

Follow the checklist in [DEPLOYMENT.md](DEPLOYMENT.md). In short:

- Render shows the new commit as **Live**
- `https://tazatokri-backend-qa.onrender.com/actuator/health/readiness` answers `UP`
- The live site loads, and the changed screen looks right on a phone
- Render logs show no new `ERROR` lines

## 6. Known quirks

- **Browser tests on a low-memory PC** can time out on the first page load even on unchanged code, because
  the dev server is still compiling. Re-run once; if it still fails locally, compare with `main`. GitHub's
  clean run is the reference.
- **Formatting:** `npm run format` would reformat many existing files. Format only the files you changed.
- **Backend tests and India time:** tests run in `Asia/Kolkata`, like the shop.
