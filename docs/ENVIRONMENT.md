# Environment settings

Set these in Render (backend) and Cloudflare Pages (frontend), or in `.env` on your PC. Never commit real
values. With the `prod` profile the backend refuses to start if a required one is missing or unsafe.

## 1. Required in production (`prod` profile)

| Variable Name | Purpose | Notes |
| --- | --- | --- |
| `DB_NAME` | MySQL database name | Default in Compose: `tazatokri` |
| `DB_APP_USER` | Application MySQL user | Default in Compose: `tazatokri_app` |
| `DB_APP_PASSWORD` | Application MySQL password | **Required** (no fallback in `prod`) |
| `DB_PASSWORD` | Password of the Flyway user, which creates and changes tables | **Required**. Docker Compose fills it from `DB_ROOT_PASSWORD` |
| `JWT_SECRET` | Signs login tokens | **Required**, at least 32 characters. Changing it logs everyone out |
| `BOOTSTRAP_OWNER_NAME` | Initial OWNER display name | Default: `TazaTokri Owner` |
| `BOOTSTRAP_OWNER_PHONE` | Initial OWNER login phone | Default: `9999999999` |
| `BOOTSTRAP_OWNER_PASSWORD` | Initial OWNER bootstrap password | **Required** (no fallback in `prod`) |
| `CORS_ALLOWED_ORIGINS` | Comma-separated allowed frontend origins | **Required** in `prod` (e.g. `https://app.example.com`) |

## 2. Database & Runtime

| Variable Name | Purpose | Default |
| --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | Active Spring profile | `prod` in Docker Compose |
| `SPRING_DATASOURCE_URL` | JDBC MySQL connection string | `jdbc:mysql://mysql:3306/tazatokri?serverTimezone=Asia/Kolkata&allowPublicKeyRetrieval=true&useSSL=false` |
| `SPRING_DATASOURCE_USERNAME` | JDBC username | `tazatokri_app` |
| `SPRING_FLYWAY_USER` | Flyway migration user | `root` |
| `TZ` | Container timezone | `Asia/Kolkata` |
| `JAVA_TOOL_OPTIONS` | Extra start options for Java, set in Render. The options in `backend/Dockerfile` win, so change them there | not needed |
| `APP_VERSION` | Application version tag | `0.4.0` |
| `PUSH_CONTACT` | Address of the app, told to Google, Mozilla and Apple with each phone alert | The live site's address |
| `RATE_LIMIT_CLIENT_IP_HEADER` | Header with the visitor's real address, for the login and request limits. Only name one that the service in front of the server always writes itself; empty = use `X-Forwarded-For` from trusted proxies | `CF-Connecting-IP` with `prod`, else empty |

## 3. Storage & Backups

| Variable Name | Purpose | Default / Staging Path |
| --- | --- | --- |
| `PHOTO_STORAGE` | Where delivery and complaint photos are kept: `DATABASE`, `S3`, `R2` or `LOCAL`. Never `LOCAL` on Render, whose disk is wiped at every restart. The old name `STORAGE_PROVIDER` is not read any more | `DATABASE` |
| `STORAGE_LOCAL_DIR` | Private folder for photos with `LOCAL`, and for photos from before | `/app/data/private-uploads` |
| `APP_BACKUP_DIR` | Private writable directory for ZIP backups | `/app/data/backups` |
| `BACKUP_STATUS_FILE` | Optional external backup status JSON path | `/app/data/backup-status/backup-status.json` |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | S3-compatible storage for proof photos; bucket and both keys are required when `PHOTO_STORAGE` is `S3`/`R2` (see `BACKUPS.md`) | Empty |

## 4. Payments (Razorpay)

| Variable Name | Purpose | Default |
| --- | --- | --- |
| `RAZORPAY_KEY_ID` | Razorpay API Key ID | Empty (disables online payments if unset) |
| `RAZORPAY_KEY_SECRET` | Razorpay API Key Secret | Empty |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay Webhook HMAC secret | Empty |

## 5. Optional Integrations & Observability

| Variable Name | Purpose | Default |
| --- | --- | --- |
| `WHATSAPP_ENABLED` | Enable WhatsApp Cloud API notifications | `false` (uses manual fallback) |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta WhatsApp Phone Number ID | Empty |
| `WHATSAPP_ACCESS_TOKEN` | Meta Graph API Bearer Token | Empty |
| `WHATSAPP_BUSINESS_ACCOUNT_ID` | WhatsApp Business Account ID | Empty |
| `WHATSAPP_API_VERSION` | Graph API version | `v21.0` |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | Webhook verification token | Empty |
| `WHATSAPP_SHOP_SUPPORT_PHONE` | Shop support phone for customer templates | `9999999999` |
| `GEMINI_ENABLED` | Allow the app to use Google Gemini at all | `false` |
| `GEMINI_API_KEY` | Gemini API key | Empty |
| `GEMINI_MODEL` | Backup model for the assistant and for bill photos | `gemini-4-hydrogen` |
| `GEMINI_MAX_UPLOAD_BYTES` | Max upload size for AI draft extraction | `5242880` |
| `BILL_PHOTOS_ENABLED` | Let staff send the item lines of a bill photo to Google to be read (also needs `GEMINI_ENABLED` and `GEMINI_API_KEY`). The owner decides | `false` |
| `BILL_PHOTOS_MODEL` | Model that reads bill photos | `gemini-3.5-flash-lite` |
| `DATA_GOV_API_KEY` | Free key from data.gov.in: the app then gets the mandi prices itself every morning. Empty = load the CSV file by hand | empty |
| `MANDI_STATE` | Which state's markets to get | `Maharashtra` |
| `ASSISTANT_ENABLED` | Show the AI assistant, morning sentences and monthly note (also needs `GEMINI_ENABLED` and `GEMINI_API_KEY`) | `false` |
| `ASSISTANT_MODEL` | The assistant's main model. Each model has its own free limit; see it in [AI Studio](https://aistudio.google.com/rate-limit) | `gemini-3.5-flash-lite` |
| `ASSISTANT_EMBEDDING_MODEL` | Finds the right part of the shop guide by meaning | `gemini-embedding-2` |
| `ASSISTANT_ROLES` | Who may use the assistant. Keep `OWNER,STAFF` on Gemini's free tier | `OWNER,STAFF` |
| `ASSISTANT_LIMIT_OWNER` / `_STAFF` / `_DELIVERY` / `_CUSTOMER` | Questions per person per day | `200` / `100` / `50` / `20` |
| `CHEF_ENABLED` | Let TazaTokri Chef ask the AI to write a recipe for the customer's family (also needs `GEMINI_ENABLED` and `GEMINI_API_KEY`). Off: customers get our own recipes | `true` |
| `CHEF_NEW_PER_DAY` | How many new recipes the AI may write in a day, for all customers together. A recipe that was written once is kept and costs nothing | `150` |
| `MANDI_NEAREST_MARKET` | The shop's nearest mandi, as named in the price file. The Mandi prices page and the assistant compare with it unless another is chosen; on a day it has no prices they use the average of all markets. Empty: always the average | `APMC Pune` |
| `DELIVERY_OTP_TTL_MINUTES` | Delivery OTP expiration window | `30` |
| `DELIVERY_OTP_MAX_ATTEMPTS` | Max OTP verification attempts | `5` |
| `DELIVERY_POD_MAX_UPLOAD_BYTES` | Max POD photo upload size | `5242880` |
| `DELIVERY_POD_REQUIRE_PHOTO` | Require photo proof on delivery | `false` |
| `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_TRACES_SAMPLE_RATE` | Crash alerts. The server sends its own errors and the website's errors to Sentry, without phone numbers, emails or codes (`SentrySender`) | Off if DSN empty |

## 6. Frontend Build-Time Variables

| Variable Name | Purpose | Default |
| --- | --- | --- |
| `VITE_API_URL` | Optional API base URL (empty when proxied via Nginx) | `""` |
| `VITE_ENABLE_MSW` | Use made-up data instead of the backend, for UI work | `false` |

## 7. Shop rules

Prices, delivery charges, minimum order and cut-off time are not environment settings. Their starting values
are the `app.delivery`, `app.order` and `app.pricing` lines in
[application.properties](../backend/src/main/resources/application.properties).
