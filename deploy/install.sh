#!/usr/bin/env bash
# First install of qOLS on the shared VPS (the steps of deploy/README.md). Run as root:
#   bash install.sh <dns-name>
# Expects the deploy/ files and qols-actions.pub next to it. Safe to run again.
# It only creates qOLS things; the other projects are not modified.
set -euo pipefail

die() { echo "ERROR: $*" >&2; exit 1; }
step() { echo; echo "== $*"; }

[[ $EUID -eq 0 ]] || die "run as root"
NAME="${1:-}"
[[ "$NAME" =~ ^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$ ]] || die "usage: bash install.sh <dns-name>"
cd "$(dirname "$(readlink -f "$0")")"

step "Checks"
for f in receive_release.py qols.service qols.nginx.conf qols-ratelimit.conf sudoers.qols-deploy qols-actions.pub; do
  [[ -f $f ]] || die "missing file: $f"
done
for c in nginx certbot psql pg_dump openssl visudo ss curl python3; do
  command -v "$c" >/dev/null || die "missing command: $c"
done
[[ -x /usr/local/bin/npm ]] || die "missing /usr/local/bin/npm"
[[ "$(/usr/local/bin/node -v)" == v26.* ]] || die "/usr/local/bin/node must be Node 26"
if ss -ltn | grep -qE ':8003\b' && ! systemctl is-active --quiet qols.service; then
  die "port 8003 is used by something else"
fi
server_ip=$(curl -4 -fsS --max-time 10 https://api.ipify.org)
dns_ip=$(getent ahostsv4 "$NAME" | awk 'NR==1 {print $1}' || true)
[[ "$dns_ip" == "$server_ip" ]] || die "$NAME resolves to '${dns_ip:-nothing}', this server is $server_ip"
read -r pubkey < qols-actions.pub
[[ "$pubkey" == ssh-ed25519\ * ]] || die "qols-actions.pub is not an ed25519 public key"

step "Accounts and directories"
id qols >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin qols
id qols-deploy >/dev/null 2>&1 || useradd --system --create-home --shell /bin/bash qols-deploy
usermod -aG qols qols-deploy
install -d -o qols-deploy -g qols-deploy -m 0755 /srv/qols /srv/qols/releases
install -d -o qols-deploy -g qols-deploy -m 0700 /srv/qols/backups
install -d -o root -g qols -m 0750 /etc/qols

step "Database and environment file"
pg() { (cd /tmp && sudo -u postgres psql -v ON_ERROR_STOP=1 "$@"); }
if [[ ! -f /etc/qols/qols.env ]]; then
  password=$(openssl rand -hex 24)
  if [[ -z "$(pg -tAc "SELECT 1 FROM pg_roles WHERE rolname='qols'")" ]]; then
    pg -c "CREATE ROLE qols LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE" >/dev/null
  fi
  # Through stdin so the password never shows in the process list.
  pg >/dev/null <<<"ALTER ROLE qols PASSWORD '$password';"
  (
    umask 027
    printf 'HOST=127.0.0.1\nPORT=8003\nDATABASE_URL=postgres://qols:%s@127.0.0.1:5432/qols\n' "$password" > /etc/qols/qols.env
  )
  chown root:qols /etc/qols/qols.env
  chmod 0640 /etc/qols/qols.env
fi
if [[ -z "$(pg -tAc "SELECT 1 FROM pg_database WHERE datname='qols'")" ]]; then
  pg -c "CREATE DATABASE qols OWNER qols" >/dev/null
fi
pg -c "REVOKE ALL ON DATABASE qols FROM PUBLIC" >/dev/null

step "Receiver, sudoers, service and deploy key"
install -o root -g root -m 0755 receive_release.py /usr/local/libexec/qols-receive
visudo -cf sudoers.qols-deploy
install -o root -g root -m 0440 sudoers.qols-deploy /etc/sudoers.d/qols-deploy
install -m 0644 qols.service /etc/systemd/system/qols.service
systemctl daemon-reload
systemctl enable qols.service   # it starts on the first publish
home=$(getent passwd qols-deploy | cut -d: -f6)
install -d -o qols-deploy -g qols-deploy -m 0700 "$home/.ssh"
printf 'restrict,command="/usr/local/libexec/qols-receive" %s\n' "$pubkey" > "$home/.ssh/authorized_keys"
chown qols-deploy:qols-deploy "$home/.ssh/authorized_keys"
chmod 0600 "$home/.ssh/authorized_keys"

step "Certificate and nginx"
site=/etc/nginx/sites-available/qols
link=/etc/nginx/sites-enabled/qols
reload_nginx() {
  if ! nginx -t; then
    rm -f "$link" /etc/nginx/conf.d/qols-ratelimit.conf
    die "nginx rejected the qOLS config; it was removed and nginx was not reloaded"
  fi
  systemctl reload nginx
}
install -d -m 0755 /var/www/letsencrypt
if [[ ! -f /etc/letsencrypt/live/$NAME/fullchain.pem ]]; then
  cat > "$site" <<EOF
server {
    listen 80;
    server_name $NAME;
    location /.well-known/acme-challenge/ { root /var/www/letsencrypt; }
    location / { return 503; }
}
EOF
  ln -sfn "$site" "$link"
  reload_nginx
  certbot certonly --non-interactive --agree-tos --webroot -w /var/www/letsencrypt \
    --deploy-hook "systemctl reload nginx" -d "$NAME"
fi
install -m 0644 qols-ratelimit.conf /etc/nginx/conf.d/qols-ratelimit.conf
sed "s/qols.example.duckdns.org/$NAME/g" qols.nginx.conf > "$site"
ln -sfn "$site" "$link"
reload_nginx

step "Done"
allow=$(sshd -T 2>/dev/null | grep -i '^allow\(users\|groups\)' || true)
[[ -z "$allow" ]] || echo "WARNING: sshd restricts logins; make sure qols-deploy is allowed: $allow"
echo "qOLS is installed for https://$NAME. It answers once GitHub Actions publishes the first release."
