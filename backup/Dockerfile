# ARM64-friendly backup sidecar.
# - postgresql-client gives us pg_dump matching the v16 server
# - oci-cli uploads the dump to Object Storage
# - crond (busybox) runs the job on schedule
FROM alpine:3.20

RUN apk add --no-cache \
    bash \
    coreutils \
    tzdata \
    gzip \
    curl \
    ca-certificates \
    postgresql16-client \
    python3 \
    py3-pip \
    && pip install --break-system-packages --no-cache-dir oci-cli

COPY entrypoint.sh /entrypoint.sh
COPY backup.sh /usr/local/bin/backup.sh
RUN chmod +x /entrypoint.sh /usr/local/bin/backup.sh

ENTRYPOINT ["/entrypoint.sh"]
