#!/bin/bash
# Daily pg_dump -> gzip -> OCI Object Storage upload, then prune old backups.

set -euo pipefail

# Load env (cron strips it)
set -a
# shellcheck disable=SC1091
source /etc/backup.env
set +a

TS="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="/tmp/priju-${TS}.sql.gz"
OBJECT_NAME="priju-${TS}.sql.gz"

echo "[$(date -u +%FT%TZ)] starting backup -> ${OBJECT_NAME}"

# Dump and compress in one pipe to avoid touching the filesystem twice.
PGPASSWORD="${POSTGRES_PASSWORD}" pg_dump \
  -h postgres \
  -U "${POSTGRES_USER}" \
  -d "${POSTGRES_DB}" \
  --no-owner \
  --no-privileges \
  | gzip -9 > "${DUMP_FILE}"

SIZE=$(stat -c%s "${DUMP_FILE}")
echo "[$(date -u +%FT%TZ)] dump complete, ${SIZE} bytes"

# Upload
oci os object put \
  --namespace "${OCI_NAMESPACE}" \
  --bucket-name "${OCI_BACKUP_BUCKET}" \
  --name "${OBJECT_NAME}" \
  --file "${DUMP_FILE}" \
  --force \
  > /dev/null

echo "[$(date -u +%FT%TZ)] uploaded ${OBJECT_NAME}"
rm -f "${DUMP_FILE}"

# Prune: list objects, drop anything older than RETAIN_DAYS.
RETAIN="${BACKUP_RETAIN_DAYS:-14}"
CUTOFF_EPOCH=$(date -u -d "${RETAIN} days ago" +%s)

oci os object list \
  --namespace "${OCI_NAMESPACE}" \
  --bucket-name "${OCI_BACKUP_BUCKET}" \
  --all \
  --query 'data[].name' \
  --raw-output 2>/dev/null \
  | tr -d '[]," ' \
  | grep -E '^priju-[0-9]{8}T[0-9]{6}Z\.sql\.gz$' \
  | while read -r name; do
      # Extract timestamp portion priju-YYYYMMDDTHHMMSSZ.sql.gz
      stamp="${name#priju-}"; stamp="${stamp%.sql.gz}"
      # Convert 20260528T023000Z -> 2026-05-28T02:30:00Z
      iso="${stamp:0:4}-${stamp:4:2}-${stamp:6:2}T${stamp:9:2}:${stamp:11:2}:${stamp:13:2}Z"
      obj_epoch=$(date -u -d "${iso}" +%s 2>/dev/null || echo 0)
      if [ "${obj_epoch}" -gt 0 ] && [ "${obj_epoch}" -lt "${CUTOFF_EPOCH}" ]; then
        echo "[$(date -u +%FT%TZ)] pruning ${name}"
        oci os object delete \
          --namespace "${OCI_NAMESPACE}" \
          --bucket-name "${OCI_BACKUP_BUCKET}" \
          --name "${name}" \
          --force > /dev/null || echo "warn: failed to delete ${name}"
      fi
    done

echo "[$(date -u +%FT%TZ)] backup run done"
