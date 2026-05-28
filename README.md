# Priju Fancy — product showcase

A small, free-tier-hosted showcase site **plus a Flutter mobile app** for the
Priju Fancy shop. Shop owner posts new arrivals (image + description) from
the web admin or directly from their phone; visitors browse the latest 50
products. Older entries are automatically pruned.

## Architecture

```
                ┌──────────────────────────┐
                │  Vercel (free tier)      │
                │  Next.js frontend        │
                └────────────┬─────────────┘
                             │ HTTPS
                             ▼
   ┌──────────────────────────────────────────────────────┐
   │  Oracle Cloud Always-Free Ampere A1 VM (ARM64)       │
   │                                                      │
   │   ┌──────────┐  ┌──────────┐  ┌──────────────┐       │
   │   │  Caddy   │─▶│  api     │─▶│  postgres 16 │       │
   │   │ :80/:443 │  │ Express  │  │  (volume)    │       │
   │   └──────────┘  └────┬─────┘  └──────────────┘       │
   │                      │                               │
   │                      ▼                               │
   │              ┌──────────────┐    ┌────────────────┐  │
   │              │  backup      │    │ OCI Object     │  │
   │              │  cron sidecar│───▶│ Storage        │  │
   │              └──────────────┘    │  - products    │  │
   │                                  │  - backups     │  │
   │                                  └────────────────┘  │
   └──────────────────────────────────────────────────────┘
```

All Oracle resources live in the Always-Free tier. Total cost target: **$0/month**.

## Repo layout

```
.
├── backend/        Express API (Dockerfile, src/, migrations)
├── frontend/       Next.js site (deploys to Vercel)
├── mobile/         Flutter app (Android + iOS) — browse + admin upload
├── caddy/          Caddyfile for HTTPS termination
├── backup/         pg_dump → OCI Object Storage cron sidecar
├── docker-compose.yml   runs postgres + api + caddy + backup on the VM
├── .env.example         template; copy to .env on the VM
└── SETUP.md             step-by-step provisioning guide
```

## Core rules

- Rolling queue of **MAX_PRODUCTS=50**. Inserts trigger a cleanup that drops
  the oldest rows and their image objects.
- All admin endpoints require `Authorization: Bearer <ADMIN_TOKEN>`.
- Images are uploaded **directly from the browser to OCI Object Storage** via
  short-lived Pre-Authenticated Requests. The API never proxies image bytes.

## Quick start

See **[SETUP.md](SETUP.md)** for the full walkthrough. TL;DR:

1. Provision the OCI Ampere A1 VM and bucket; open ports 80/443 in both the
   VCN security list **and** the VM's iptables.
2. Copy `.env.example` → `.env` on the VM and fill it in.
3. Drop your OCI API private key at `secrets/oci_api_key.pem`.
4. `docker compose up -d --build` on the VM.
5. Deploy `frontend/` to Vercel with `NEXT_PUBLIC_API_BASE_URL` pointing to
   your Caddy-fronted API domain.
6. (Optional) Build the mobile app — see [mobile/README.md](mobile/README.md).
   ```bash
   cd mobile
   flutter create . --org com.priju.fancy --project-name priju_fancy
   flutter pub get
   flutter run --dart-define=API_BASE_URL=https://api.prijufancy.example.com
   ```

## API

| Method | Path                         | Auth   | Body                                            |
|--------|------------------------------|--------|-------------------------------------------------|
| GET    | `/api/products`              | public | —                                               |
| POST   | `/api/products/upload-url`   | admin  | `{ filename }`                                  |
| POST   | `/api/products`              | admin  | `{ name, description, image_url, image_key }`   |
| DELETE | `/api/products/:id`          | admin  | —                                               |
| GET    | `/health`                    | public | —                                               |

## Upload flow

```
Browser ──► API: POST /api/products/upload-url { filename }
Browser ◄── API: { uploadUrl, publicUrl, objectKey }
Browser ──► Object Storage (PUT uploadUrl, file bytes)
Browser ──► API: POST /api/products { name, description, image_url=publicUrl, image_key=objectKey }
API      ──► DB insert + cleanup (delete rows + objects past 50)
```
