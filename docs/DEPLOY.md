# Deploy AudioBooth to production

Step-by-step guide for a single-server deploy (VPS, small VM, or Raspberry Pi–class host). SQLite and local disk uploads mean **one app instance** writing to one data directory.

## 1. Provision the host

- Ubuntu 22.04+ (or similar)
- Node.js **18+** (20 LTS recommended)
- Reverse proxy with TLS (Caddy or Nginx)
- Firewall allowing 80/443 only (SSH as needed)

Microphone capture in browsers requires a **secure context**: HTTPS in production (or `localhost` for local testing).

## 2. Install Node.js

```bash
# Example using NodeSource or your distro’s Node 20 package
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs build-essential python3
node -v   # >= 18
```

`better-sqlite3` needs build tools on first `npm install`.

## 3. Create an app user and directory

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin audiobooth
sudo mkdir -p /opt/audiobooth /var/lib/audiobooth/uploads
sudo chown -R audiobooth:audiobooth /opt/audiobooth /var/lib/audiobooth
```

## 4. Ship the code

```bash
# On your machine or CI:
git clone <your-repo-url> /tmp/audiobooth
sudo rsync -a --delete \
  --exclude node_modules \
  --exclude .git \
  --exclude data \
  /tmp/audiobooth/ /opt/audiobooth/

sudo chown -R audiobooth:audiobooth /opt/audiobooth
```

Or deploy from CI with the same layout.

## 5. Configure environment

```bash
sudo -u audiobooth cp /opt/audiobooth/.env.example /opt/audiobooth/.env
sudo -u audiobooth nano /opt/audiobooth/.env
```

Set at least:

```env
NODE_ENV=production
PORT=3000
DATABASE_PATH=/var/lib/audiobooth/audiobooth.db
UPLOAD_DIR=/var/lib/audiobooth/uploads
SESSION_SECRET=<long-random-hex>
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<strong-unique-password>
ALLOWED_ORIGINS=https://audio.example.com
```

Generate a session secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 6. Install dependencies and migrate

```bash
cd /opt/audiobooth
sudo -u audiobooth npm ci --omit=dev
sudo -u audiobooth npm run init-db
```

## 7. Run under systemd

`/etc/systemd/system/audiobooth.service`:

```ini
[Unit]
Description=AudioBooth
After=network.target

[Service]
Type=simple
User=audiobooth
WorkingDirectory=/opt/audiobooth
EnvironmentFile=/opt/audiobooth/.env
ExecStart=/usr/bin/node src/server.js
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now audiobooth
sudo systemctl status audiobooth
```

## 8. TLS reverse proxy

### Option A — Caddy (automatic HTTPS)

`/etc/caddy/Caddyfile`:

```
audio.example.com {
  reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo systemctl reload caddy
```

### Option B — Nginx

```nginx
server {
  listen 443 ssl http2;
  server_name audio.example.com;

  # ssl_certificate ...;
  # ssl_certificate_key ...;

  client_max_body_size 30m;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

## 9. Smoke test

1. Visit `https://audio.example.com`
2. Sign in at **Admin** with your production password
3. Switch theme light → dark
4. Record a short clip, confirm it appears in **Library** and plays in both ears
5. Confirm deletes require admin session

## 10. Backups

Back up atomically when possible:

```bash
# Stop briefly OR use sqlite online backup API; simple approach:
sudo systemctl stop audiobooth
sudo tar -czf /var/backups/audiobooth-$(date +%F).tar.gz \
  /var/lib/audiobooth
sudo systemctl start audiobooth
```

Schedule daily copies off-box (restic, borg, cloud sync).

## 11. Updates

```bash
sudo systemctl stop audiobooth
# rsync / git pull new release into /opt/audiobooth
cd /opt/audiobooth
sudo -u audiobooth npm ci --omit=dev
sudo -u audiobooth npm run init-db
sudo systemctl start audiobooth
```

Migrations use `IF NOT EXISTS` and are safe to re-run.

## Horizontal scaling note

This design assumes **one writer** for SQLite and local files. For multiple app servers, switch to a networked database and shared object storage before scaling out — ask if you want that architecture sketched.
