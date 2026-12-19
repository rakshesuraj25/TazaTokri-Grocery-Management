# Proof photo storage and database backups (Render + TiDB Cloud)

## Proof photos

1. Create a **private** bucket (Cloudflare R2 or any S3-compatible store) and an access key limited to it.
2. In Render, set on the backend service:

| Variable | Value |
| --- | --- |
| `STORAGE_PROVIDER` | `R2` (or `S3`) |
| `S3_ENDPOINT` | R2: `https://<account-id>.r2.cloudflarestorage.com`. AWS S3: leave empty |
| `S3_REGION` | R2: `auto`. AWS S3: the bucket region |
| `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | from step 1 |

The app refuses to start if the bucket or a key is missing. After deploying, upload one proof photo,
redeploy, and check that it still opens.

## Daily database backup

`.github/workflows/db-backup.yml` runs `scripts/backup-tidb.sh` at 02:00 IST. It dumps the database,
encrypts it and uploads it to `db/` in a bucket. GitHub runs scheduled workflows **only from the default
branch**, so nothing runs until the workflow is merged to `main`.

1. Create a separate private bucket for backups, with its own access key, and a lifecycle rule that
   deletes old objects (for example after 30 days).
2. In GitHub: Settings, Secrets and variables, Actions. Add:
   `BACKUP_DB_HOST`, `BACKUP_DB_PORT` (TiDB Cloud uses 4000), `BACKUP_DB_USER`, `BACKUP_DB_PASSWORD`,
   `BACKUP_DB_NAME`, `BACKUP_PASSPHRASE` (16+ characters), `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`,
   `BACKUP_S3_ACCESS_KEY`, `BACKUP_S3_SECRET_KEY`. A read-only database user is enough.
3. Store the passphrase outside GitHub too. Without it the backups cannot be opened.
4. Run it once by hand (Actions, Database backup, Run workflow) and do one test restore.

If TiDB Cloud restricts access by IP address, GitHub's runners must be allowed to connect.
GitHub disables schedules in a public repository after 60 days without activity.

### Restore

Restore into an empty database first and check it, then point the app at it.

```bash
gpg --decrypt tazatokri-<stamp>.sql.gz.gpg | gunzip | mysql -h HOST -P 4000 -u USER -p --ssl-mode=VERIFY_IDENTITY DATABASE
```

## Outage alerts

Point an external uptime monitor at `https://<backend-host>/actuator/health` and alert on anything
other than HTTP 200.
