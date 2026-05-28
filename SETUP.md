# Priju Fancy — provisioning guide

End-to-end, $0/month setup. Follow in order.

---

## 1. Oracle Cloud account

1. Sign up at https://cloud.oracle.com (need a credit card, won't be charged on Always-Free).
2. Console → **Governance → Budgets** → create a $0 budget alert that emails you
   if anything goes paid. Do this *first*.
3. Choose a home region close to your shop (e.g. `ap-mumbai-1`).

## 2. Compute VM (Ampere A1, ARM64, Always-Free)

Console → **Compute → Instances → Create instance**:

- Image: **Canonical Ubuntu 22.04** (Minimal is fine).
- Shape: **VM.Standard.A1.Flex**, 4 OCPU, 24 GB RAM (max free allowance).
- Networking: create or reuse a VCN with a public subnet.
- SSH keys: paste your public key.
- Click **Create**.

Once it's running:

1. Console → **Networking → Reserved Public IPs** → reserve one and attach it
   to the instance (so the IP survives reboots).
2. Console → **Networking → Virtual Cloud Networks → your VCN → Security Lists**
   → add **ingress** rules for TCP **80** and **443** from `0.0.0.0/0`.
3. SSH to the VM and open the same ports in the OS firewall — Oracle Ubuntu
   images block them by default:
   ```bash
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   sudo netfilter-persistent save
   ```

## 3. Install Docker on the VM

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | \
  sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=arm64 signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo usermod -aG docker $USER
# log out / back in so the group takes effect
```

## 4. Object Storage buckets

Console → **Storage → Buckets** → **Create bucket** twice:

| Bucket               | Visibility | Purpose                         |
|----------------------|-----------|---------------------------------|
| `priju-fancy-products` | **Public** (objects readable without auth) | product images served to the site |
| `priju-fancy-backups`  | Private   | nightly Postgres dumps |

To make the products bucket public: bucket details → **Edit visibility** →
"Public — Allow read access to objects".

Take note of your **tenancy namespace** (Bucket Details page shows it) and
your home **region**.

## 5. OCI API key

Console → top-right user menu → **User settings → API Keys → Add API Key**:

- Choose **Generate API Key Pair**, download the **private** key PEM.
- After adding, copy:
  - User OCID (from the User Settings page)
  - Tenancy OCID (from the tenancy page)
  - Fingerprint (shown after upload)

## 6. Domain + DNS

- Pick a domain (any registrar; Cloudflare is free).
- Create an **A record**: `api.prijufancy.example.com` → your VM's reserved
  public IP.
- Caddy will fetch a Let's Encrypt cert automatically the first time it boots.

## 7. Clone + configure on the VM

```bash
git clone <this repo URL> priju
cd priju

cp .env.example .env
nano .env   # fill in real values

mkdir -p secrets
# upload your OCI API private key here:
cp /path/to/oci_api_key.pem secrets/oci_api_key.pem
chmod 600 secrets/oci_api_key.pem

# generate a strong admin token
openssl rand -hex 32
# paste that into ADMIN_TOKEN in .env
```

## 8. Launch the stack

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f api caddy
```

You should see:
- `caddy` succeed at obtaining a TLS cert for `$DOMAIN`.
- `api` log `listening on :4000`.
- `postgres` log `database system is ready to accept connections`.

Smoke test:
```bash
curl https://$DOMAIN/health     # → {"ok":true}
curl https://$DOMAIN/api/products
```

## 9. Frontend on Vercel

1. Push this repo to GitHub.
2. Vercel → **Add New → Project** → import the repo.
3. **Root Directory**: `frontend`.
4. Environment variables:
   - `NEXT_PUBLIC_API_BASE_URL=https://api.prijufancy.example.com`
5. Deploy.

On the backend `.env`, set `CORS_ORIGIN` to the deployed Vercel URL (and your
custom domain if you attach one), then `docker compose up -d` to apply.

## 10. Admin usage

- Visit `https://your-vercel-site/admin`.
- Paste your `ADMIN_TOKEN` once — it's stored in `localStorage`.
- Upload images via the form. The browser uploads directly to Object Storage
  via a 15-minute PAR; the API only sees metadata.

## 11. Verifying the backup job

```bash
docker compose logs -f backup
# Force a one-off run:
docker compose exec backup /usr/local/bin/backup.sh
# List archives in the backup bucket:
docker compose exec backup oci os object list \
  --namespace "$OCI_NAMESPACE" --bucket-name "$OCI_BACKUP_BUCKET"
```

Restore (locally, for example):
```bash
# Download a dump
oci os object get -ns $OCI_NAMESPACE -bn priju-fancy-backups \
  --name priju-20260528T023000Z.sql.gz --file /tmp/dump.sql.gz
gunzip -c /tmp/dump.sql.gz | psql "$DATABASE_URL"
```

## 12. Common gotchas

- **Connection refused on :443** → the OS-level iptables rules from step 2 are
  the most common cause. Re-run them and `sudo netfilter-persistent save`.
- **Caddy keeps retrying TLS** → DNS hasn't propagated yet, or port 80 isn't
  reachable from the public internet (Let's Encrypt validates on :80).
- **`<Image>` fails to load product photos** → confirm `next.config.js`
  `remotePatterns` matches your `PUBLIC_IMAGE_BASE_URL` hostname.
- **PAR upload returns 404** → double-check `OCI_NAMESPACE`/`OCI_BUCKET` and
  that the API can read `OCI_PRIVATE_KEY_PATH` inside the container.
- **Oracle reclaims idle Always-Free VMs** → keep traffic non-zero (the
  Vercel revalidate already hits `/api/products`) and set the budget alert.
