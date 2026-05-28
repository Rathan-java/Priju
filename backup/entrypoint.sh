#!/bin/bash
# Writes an OCI CLI config from env vars, installs the crontab, then runs crond
# in the foreground so the container stays up.

set -euo pipefail

# 1. Build ~/.oci/config from env so `oci os object put` can authenticate.
mkdir -p /root/.oci
cat > /root/.oci/config <<EOF
[DEFAULT]
user=${OCI_USER_OCID}
fingerprint=${OCI_FINGERPRINT}
tenancy=${OCI_TENANCY_OCID}
region=${OCI_REGION}
key_file=${OCI_PRIVATE_KEY_PATH}
EOF
chmod 600 /root/.oci/config

# 2. Export env vars for the cron-spawned shell (cron strips env by default).
{
  echo "POSTGRES_USER=${POSTGRES_USER}"
  echo "POSTGRES_PASSWORD=${POSTGRES_PASSWORD}"
  echo "POSTGRES_DB=${POSTGRES_DB}"
  echo "OCI_NAMESPACE=${OCI_NAMESPACE}"
  echo "OCI_BACKUP_BUCKET=${OCI_BACKUP_BUCKET}"
  echo "OCI_REGION=${OCI_REGION}"
  echo "BACKUP_RETAIN_DAYS=${BACKUP_RETAIN_DAYS:-14}"
} > /etc/backup.env
chmod 600 /etc/backup.env

# 3. Install crontab. BACKUP_CRON defaults to 02:30 UTC daily.
CRON_LINE="${BACKUP_CRON:-30 2 * * *}"
mkdir -p /etc/crontabs
cat > /etc/crontabs/root <<EOF
${CRON_LINE} /usr/local/bin/backup.sh >> /var/log/backup.log 2>&1
EOF

# 4. Make sure log file exists so tail -f works.
touch /var/log/backup.log

echo "[backup] cron installed: ${CRON_LINE}"
echo "[backup] starting crond + tailing log..."

# Run crond in the foreground (-f) and also tail the log so output reaches docker logs.
crond -f -l 2 &
CROND_PID=$!

tail -F /var/log/backup.log &
TAIL_PID=$!

# Forward signals cleanly
trap 'kill -TERM $CROND_PID $TAIL_PID 2>/dev/null || true; wait' TERM INT
wait
