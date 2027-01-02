# Backups

## Database

The private repository `tazatokri-backups` copies the database three times a day, at about 02:00, 13:40 and 21:40
India time. So if the database is ever lost, at most about half a day of work is gone. It encrypts each copy and
restores it into an empty database to prove that it works. The night's copy is kept for 30 days, the two others for 7.
Its README explains the settings and how to download a backup.

The passphrase is kept outside GitHub. Without it, no backup can be opened.

### Restore

Restore into a **new, empty** database first, check it, and only then point the app at it.

```bash
gpg --decrypt tazatokri-DATE.sql.gz.gpg | gunzip > restore.sql
mysql -h HOST -P 4000 -u USER -p --ssl-mode=VERIFY_IDENTITY NEW_EMPTY_DATABASE < restore.sql
```

`restore.sql` is not encrypted and holds customer data. Delete it afterwards.

## Delivery and complaint photos

Own profile photos, and the photos of vegetables and dishes, are in every backup.

Photos of a problem and of the delivered bag are kept in the database too, in the table `stored_photos`. They
survive every restart and cost nothing. The website makes each one smaller than 0.5 MB before it is sent; the
server takes at most 2 MB.

**These photos have their own backup**, every Sunday night, kept for 15 days. GitHub keeps only 500 MB for free, and
many copies of all photos would fill that. If the photos grow above 140 MB, this backup fails on purpose and GitHub
sends a mail: then it is time for a bucket, below. The orders, complaints and refunds are in the daily backups.

With very many photos, use a private S3-compatible bucket instead and set these in Render. Photos that are in
the database already still open.

| Variable | Value |
| --- | --- |
| `PHOTO_STORAGE` | `R2` or `S3` |
| `S3_ENDPOINT` | Cloudflare R2: `https://<account-id>.r2.cloudflarestorage.com`. AWS S3: leave empty |
| `S3_REGION` | Cloudflare R2: `auto`. AWS S3: the bucket's region |
| `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | the bucket and a key that can open only that bucket |

The backend refuses to start if the bucket or a key is missing. Afterwards, upload one photo, redeploy, and
check that it still opens.

## Backups page in the app

`/staff/backups` makes a ZIP of the shop's records for reading. It leaves out passwords and cannot restore
the database, and on Render the file is lost at the next restart.
