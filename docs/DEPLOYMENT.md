# Deployment

| Part | Where | Updates when |
| --- | --- | --- |
| Website | Cloudflare Pages | you push to `qa-tidb` |
| Backend | Render (Docker, `backend/Dockerfile`) | you push to `qa-tidb` |
| Database | TiDB Cloud | the backend starts and runs new Flyway migrations |

**Every push to `qa-tidb` goes live, even if a check is red.** Do not delete that branch.

The website finds the backend through `VITE_API_URL`, set in Cloudflare Pages. The backend accepts the
website through `CORS_ALLOWED_ORIGINS`, set in Render. See [ENVIRONMENT.md](ENVIRONMENT.md).

## Release

1. When the work is in `main`, open a pull request from `main` into `qa-tidb`.
2. Wait for the checks to pass, then merge.
3. On Render, wait for the deploy to say **Live**. A start can take more than two minutes.
4. Check the live app:
   - `https://<backend>/actuator/health/readiness` says `UP`
   - log in, and the dashboard opens
   - the shop and the price board show today's prices

The website goes live a few minutes before the backend. If the backend build fails, the old backend keeps running:
read the Render log, fix it and release again soon, or roll the website back so both match.

Render's health check path is `/actuator/health/liveness`. A new version gets visitors only after it answers there.
Changing this setting restarts the app.

## The server is small

Render's free server has 512 MB of memory and 0.15 of a processor. If the app needs more memory, Render stops it and
starts it again, and the shop is offline for some minutes. The log shows nothing about it; Render's **Events** page does:
"Ran out of memory".

- The start options in `backend/Dockerfile` are chosen for this size. Do not put back `-XX:+UseG1GC`, and keep
  `-XX:TieredStopAtLevel=1`.
- Never start two timed jobs in the same minute. Morning message: every half hour from 7:00. Prices: from 7:15. Monthly
  note: 7:10 on the 1st.
- Before a change that loads a lot of data, try it with the same limit: `docker run --memory=512m --memory-swap=512m ...`.

## Moving the database to another server

Done on 27 December 2026: the database moved from Tokyo to Singapore, where the server is. One question to it took about
70 ms before and takes a few milliseconds at most now. The app was stopped for 23 minutes; the copy itself took 8.

The private repository `tazatokri-backups` has the workflow **Move the database**. It only reads the old database, never
overwrites a new one that has tables, and compares every row afterwards. The steps, if we ever need them again:

**By day, without touching the shop**

1. TiDB Cloud: create a free *Starter* instance next to the server, with a spending limit of 0. Open *Connect* and make a
   password. TiDB shows it only once, and it is needed twice: today and at night.
2. `tazatokri-backups` → Settings → Secrets: add `NEW_DB_HOST`, `NEW_DB_USER` and `NEW_DB_PASSWORD`.
3. Run *Move the database* with `practice`. It must end with "Old and new are the same".

**At night, shop closed, with the owner's yes**

1. Run *Database backup* once more. If a release is waiting, release it first and check it.
2. Render → Settings: suspend the service, so nobody can write.
3. Run *Move the database* with `real`. It must end with "Old and new are the same". It fails if somebody still writes.
4. While it runs, prepare Render → Environment: the host in `SPRING_DATASOURCE_URL`, both user names, and the new password
   in `DB_APP_PASSWORD` and in `DB_PASSWORD`. Press *Save* only when the copy is finished: a server that starts on an empty
   database makes its own tables there.
5. Resume the service, then **Manual Deploy → Deploy latest commit**. Saved settings count only from the next deploy on;
   *Resume* alone would start the server on the old database. Do not ask a sleeping server again and again: Render then
   answers 429 for a while.
6. The log must name the new host in the line `FlywayExecutor … Database:`. Then check the live app as after a release.
7. `tazatokri-backups` → Secrets: put the new host and the new `.backup` user in `BACKUP_DB_HOST` and `BACKUP_DB_USER`, and
   run *Database backup* once.

**Way back:** put the old host and user names back in Render, with a new password made in TiDB for the old database, and
deploy. That is safe only until the first new bill or order; after that they would be missing in the old database. The old
database in Tokyo stays until 10 January 2027 and can be deleted then.

Order numbers can jump after a move, for example from 120 to 30,001. TiDB does that, and it does no harm.

## Razorpay webhook (owner, once)

A webhook is a message that Razorpay sends to our server when a payment arrives. Without it our server still finds the
payment by asking, within a minute or two. With it the order appears at once, also when the customer closed the page.

1. Razorpay Dashboard → *Account & Settings* → *Webhooks* → *Add new webhook*. Test mode and live mode each have their own.
2. URL: `https://tazatokri-backend-qa.onrender.com/api/payments/razorpay/webhook`
3. Secret: a long random text of your own. Never send it to anyone or put it in Git.
4. Events: `payment.captured`, `order.paid`, `payment.failed`.
5. Render → the backend → *Environment*: put the same secret into `RAZORPAY_WEBHOOK_SECRET` and save. The server restarts,
   so do it after the shop closes.

## Undo a bad release

- **The app is broken but the data is fine:** in Render and in Cloudflare Pages, roll back to the previous
  deployment. Then revert the commit on `qa-tidb`, or the next push brings the problem back.
- **A rollback does not undo a database migration.** The old version must still work with the new tables,
  so add columns first and remove old ones only in a later release.
- **The data is damaged:** stop the backend, then follow [BACKUPS.md](BACKUPS.md). A restore loses
  everything recorded after that backup, so never use it for an ordinary bug. Afterwards, compare with
  the Razorpay dashboard and the shop's own records.

Never edit a migration that has already run. Add a new one.

## When something goes wrong

1. Open the Render logs. Every error shown to a user has an `X-Correlation-Id`; search the logs for it.
2. Check `/actuator/health/readiness`. It fails when the database cannot be reached.
3. If a password or key may have leaked, change it first and investigate second. A new `JWT_SECRET` logs
   everyone out. Deleting a secret from Git does not help: it stays in the history.

For alerts, point a free uptime monitor at `https://<backend>/actuator/health/readiness`.
