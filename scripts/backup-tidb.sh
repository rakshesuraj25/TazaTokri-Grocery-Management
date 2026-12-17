#!/usr/bin/env bash
# Dumps the database, encrypts it and uploads it to an S3-compatible bucket.
# Run daily by .github/workflows/db-backup.yml. All settings come from the environment.
#
# Restore (into an EMPTY database, never straight over the live one):
#   gpg --decrypt tazatokri-<stamp>.sql.gz.gpg | gunzip | mysql -h HOST -P PORT -u USER -p DATABASE
set -euo pipefail

: "${BACKUP_DB_HOST:?}" "${BACKUP_DB_USER:?}" "${BACKUP_DB_PASSWORD:?}" "${BACKUP_DB_NAME:?}"
: "${BACKUP_PASSPHRASE:?}" "${BACKUP_S3_BUCKET:?}" "${BACKUP_S3_ENDPOINT:?}"
: "${AWS_ACCESS_KEY_ID:?}" "${AWS_SECRET_ACCESS_KEY:?}"

[ "${#BACKUP_PASSPHRASE}" -ge 16 ] || { echo "BACKUP_PASSPHRASE must be at least 16 characters" >&2; exit 1; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
name="tazatokri-$(date -u +%Y%m%dT%H%M%SZ).sql.gz.gpg"

# TLS with server verification is required; TiDB Cloud rejects plain connections.
MYSQL_PWD="$BACKUP_DB_PASSWORD" mysqldump \
  --host="$BACKUP_DB_HOST" --port="${BACKUP_DB_PORT:-4000}" --user="$BACKUP_DB_USER" \
  --ssl-mode="${BACKUP_DB_SSL_MODE:-VERIFY_IDENTITY}" \
  --ssl-ca="${BACKUP_DB_SSL_CA:-/etc/ssl/certs/ca-certificates.crt}" \
  --single-transaction --quick --hex-blob --no-tablespaces \
  --set-gtid-purged=OFF --column-statistics=0 \
  "$BACKUP_DB_NAME" > "$work/dump.sql"

# Refuse to store a truncated or empty dump as if it were a good backup.
tail -n 1 "$work/dump.sql" | grep -q '^-- Dump completed' || { echo "Dump is incomplete" >&2; exit 1; }
grep -q '^CREATE TABLE' "$work/dump.sql" || { echo "Dump contains no tables" >&2; exit 1; }

gzip -9 "$work/dump.sql"
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 \
  --symmetric --cipher-algo AES256 --output "$work/$name" "$work/dump.sql.gz" 3<<<"$BACKUP_PASSPHRASE"

# R2 does not accept the CLI's newer optional checksums.
AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_DEFAULT_REGION="${BACKUP_S3_REGION:-auto}" \
  aws s3 cp "$work/$name" "s3://$BACKUP_S3_BUCKET/db/$name" \
  --endpoint-url "$BACKUP_S3_ENDPOINT" --only-show-errors

echo "Uploaded db/$name ($(wc -c < "$work/$name") bytes)"
