# Backups

## Database

The private repository `tazatokri-backups` copies the database every night at about 02:00 India time. It
encrypts the copy, keeps it for 30 days, and restores it into an empty database to prove that it works. Its
README explains the settings and how to download a backup.

The passphrase is kept outside GitHub. Without it, no backup can be opened.

### Restore

Restore into a **new, empty** database first, check it, and only then point the app at it.

```bash
gpg --decrypt tazatokri-DATE.sql.gz.gpg | gunzip > restore.sql
mysql -h HOST -P 4000 -u USER -p --ssl-mode=VERIFY_IDENTITY NEW_EMPTY_DATABASE < restore.sql
```

`restore.sql` is not encrypted and holds customer data. Delete it afterwards.

## Delivery and complaint photos

Own profile photos are small and live in the database, so the backup has them.

**Delivery and complaint photos are not in the database backup.** By default they are saved on the server's own disk, which
Render wipes on every restart. To keep them, use a private S3-compatible bucket and set these in Render:

| Variable | Value |
| --- | --- |
| `STORAGE_PROVIDER` | `R2` or `S3` |
| `S3_ENDPOINT` | Cloudflare R2: `https://<account-id>.r2.cloudflarestorage.com`. AWS S3: leave empty |
| `S3_REGION` | Cloudflare R2: `auto`. AWS S3: the bucket's region |
| `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | the bucket and a key that can open only that bucket |

The backend refuses to start if the bucket or a key is missing. Afterwards, upload one photo, redeploy, and
check that it still opens.

## Backups page in the app

`/staff/backups` makes a ZIP of the shop's records for reading. It leaves out passwords and cannot restore
the database, and on Render the file is lost at the next restart.
