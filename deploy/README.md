# Deploy: qOLS on the Flight7 VPS

Shared Contabo Ubuntu 24.04 VPS (same host as `doc_flight7` and `checklists`). nginx + Let's Encrypt in
front, the Node API on `127.0.0.1:8003`, PostgreSQL on localhost. GitHub Actions builds the web bundle in CI and
ships every push to `main` over a restricted SSH key once `QOLS_DEPLOY_ENABLED=true`.

| Item | Value |
|---|---|
| Service account | `qols` (no shell; runs node) |
| Deploy account | `qols-deploy` (SSH forced command only; member of group `qols` to read the env file) |
| Releases | `/srv/qols/releases/<sha>/` (prebuilt `apps/web/dist` + API + geometry + `node_modules`) |
| Active / previous | `/srv/qols/current`, `/srv/qols/previous` (symlinks) |
| DB backups | `/srv/qols/backups/*.dump` (`pg_dump` before every migrate, last 10; mode 0700) |
| Env file | `/etc/qols/qols.env` (`root:qols`, `0640`), see `qols.env.example` |
| Receiver | `/usr/local/libexec/qols-receive` (root-owned copy of `receive_release.py`, 0755) |
| Port | `127.0.0.1:8003` (verify it is free: 3001 and 8002 belong to the other projects) |

There is no login: the site is public and open source. Protection is isolation (see "Isolation") plus nginx rate
limiting. Each browser only sees its own saved projects.

## Files

- `receive_release.py`: forced-command receiver. `publish <sha>` (tar.gz on stdin), `rollback`, `status`.
  Runs `npm ci --omit=dev`, `pg_dump`, migrations, swaps `current`, restarts the service and checks that
  `/api/health` reports the SHA; restores the previous release if that fails.
- `test_receive_release.py`: unit tests (`python3 -m unittest discover -s deploy -p 'test_*.py'`).
- `qols.service`: hardened systemd unit. `qols.nginx.conf`: vhost. `qols-ratelimit.conf`: `limit_req_zone`.
- `sudoers.qols-deploy`: lets the deploy account run only `systemctl restart qols.service`.

## First install (an administrator runs this on the VPS with sudo)

1. Confirm the port is free: `ss -ltnp | grep -E ':8003\b'` (must print nothing).
2. Accounts and directories:
   ```bash
   useradd --system --no-create-home --shell /usr/sbin/nologin qols
   useradd --system --create-home --shell /bin/bash qols-deploy
   usermod -aG qols qols-deploy
   install -d -o qols-deploy -g qols-deploy -m 0755 /srv/qols /srv/qols/releases
   install -d -o qols-deploy -g qols-deploy -m 0700 /srv/qols/backups
   install -d -o root -g qols -m 0750 /etc/qols
   ```
   Make sure `qols` and `qols-deploy` are NOT members of the groups of `flight7` or `checklists`.
3. PostgreSQL (the role cannot create roles or databases, and nobody else can connect to its database):
   ```bash
   sudo -u postgres psql -c "CREATE ROLE qols LOGIN PASSWORD 'CHANGE_ME' NOSUPERUSER NOCREATEDB NOCREATEROLE"
   sudo -u postgres psql -c "CREATE DATABASE qols OWNER qols"
   sudo -u postgres psql -c "REVOKE ALL ON DATABASE qols FROM PUBLIC"
   sudo -u postgres psql -c '\l'   # CHECK ONLY: do flight7/checklists grant CONNECT to PUBLIC? Report it, do not change it here.
   ```
   `pg_hba.conf` should use `scram-sha-256` for local TCP connections and Postgres must listen on localhost only.
4. Environment file: copy `qols.env.example` to `/etc/qols/qols.env`, set the real password, then
   `chown root:qols /etc/qols/qols.env && chmod 0640 /etc/qols/qols.env`.
5. Certificate and nginx (pick the DuckDNS name, e.g. `qols.<name>.duckdns.org`):
   ```bash
   NAME=qols.CHANGE_ME.duckdns.org
   certbot certonly --webroot -w /var/www/letsencrypt -d "$NAME"
   install -m 0644 deploy/qols-ratelimit.conf /etc/nginx/conf.d/qols-ratelimit.conf
   sed "s/qols.example.duckdns.org/$NAME/g" deploy/qols.nginx.conf > /etc/nginx/sites-available/qols
   ln -s /etc/nginx/sites-available/qols /etc/nginx/sites-enabled/qols
   nginx -t && systemctl reload nginx
   ```
   If the certificate does not exist yet, comment out the 443 block first, reload, run certbot, then restore it.
6. Receiver, sudoers and service:
   ```bash
   install -o root -g root -m 0755 deploy/receive_release.py /usr/local/libexec/qols-receive
   visudo -cf deploy/sudoers.qols-deploy && install -m 0440 deploy/sudoers.qols-deploy /etc/sudoers.d/qols-deploy
   install -m 0644 deploy/qols.service /etc/systemd/system/qols.service
   systemctl daemon-reload && systemctl enable qols.service   # it starts on the first publish
   ```
7. SSH key for GitHub Actions: in `~qols-deploy/.ssh/authorized_keys` (mode 0600) add
   `restrict,command="/usr/local/libexec/qols-receive" ssh-ed25519 <PUBLIC_KEY>`.
8. Firewall: `ufw status` must allow only 22, 80 and 443; `ss -ltnp | grep 5432` must show Postgres on `127.0.0.1` only.
9. GitHub repository settings:
   - Secrets: `QOLS_VPS_SSH_KEY` (private key), `QOLS_VPS_KNOWN_HOSTS` (verified host key line), `VITE_CESIUM_ION_TOKEN`.
   - Variables: `QOLS_VPS_HOST`, `QOLS_VPS_PORT` (optional), `QOLS_SITE_URL` (`https://NAME`), `QOLS_DEPLOY_ENABLED=true`.
   - Restrict the Cesium ion token by URL to the site, since it is public in the bundle.

## Operations

```bash
sudo -u qols-deploy /usr/local/libexec/qols-receive status
sudo -u qols-deploy /usr/local/libexec/qols-receive rollback    # previous release + restart + verify
journalctl -u qols -n 100 --no-pager
curl -s https://NAME/api/health        # {"status":"ok","revision":"<sha>","db":"ok"}
```

Rollback does not revert migrations. To restore the database:
`sudo -u postgres pg_restore --clean --if-exists -d qols /srv/qols/backups/<file>.dump`.

Manual deploy from GitHub: `gh workflow run ci-deploy.yml --ref main`.

## Isolation checks

- `sudo -u qols cat /etc/checklists/checklists.env` must fail with permission denied.
- `systemd-analyze security qols.service` should report a low exposure score.
- `curl -I https://NAME/.env` must return 403 or 404.
- More than ~50 quick requests to `/api/calculate` must start returning 503 (nginx rate limit).
- The CSP is `Report-Only`. After the first deploy, open the site, check the browser console for violations,
  fix `qols.nginx.conf`, and rename the header to `Content-Security-Policy` to enforce it.
