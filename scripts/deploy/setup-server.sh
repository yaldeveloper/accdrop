#!/usr/bin/env bash
# AccDrop one-shot server setup (Ubuntu 24.04). Run as root:  bash setup-server.sh
set -euo pipefail
DOMAIN="accdrop.ir"
APP=/opt/accdrop
export DEBIAN_FRONTEND=noninteractive

echo "== Admin settings (typed here, stored only in /opt/accdrop/.env.local) =="
read -rp "Admin mobile(s), comma separated (e.g. 09121234567): " ADMIN_MOBILES
read -rsp "Admin password (12+ chars): " ADMIN_PW; echo
read -rp "Card number (16 digits, or empty to skip): " CARD_NUMBER
read -rp "Card holder name: " CARD_HOLDER
read -rp "Card bank: " CARD_BANK
read -rp "Email for SSL certificate: " SSL_EMAIL

echo "== Swap (2GB) =="
if ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile; chmod 600 /swapfile; mkswap /swapfile; swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== Packages =="
apt-get update -y
apt-get install -y curl git ca-certificates nginx postgresql ufw certbot python3-certbot-nginx openssl
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs

echo "== Postgres =="
DBPASS=$(openssl rand -hex 24)
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='accdrop'" | grep -q 1 \
  && sudo -u postgres psql -c "ALTER ROLE accdrop PASSWORD '$DBPASS'" \
  || sudo -u postgres psql -c "CREATE ROLE accdrop LOGIN PASSWORD '$DBPASS'"
sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='accdrop'" | grep -q 1 \
  || sudo -u postgres createdb -O accdrop accdrop

echo "== App =="
id accdrop >/dev/null 2>&1 || useradd -r -m -d /home/accdrop -s /bin/bash accdrop
if [ -d $APP/.git ]; then git -C $APP pull --ff-only; else git clone https://github.com/yaldeveloper/accdrop $APP; fi
chown -R accdrop:accdrop $APP
cd $APP
HASH=$(printf '%s\n' "$ADMIN_PW" | sudo -u accdrop node scripts/hash-password.mjs 2>/dev/null | tail -1)
case "$HASH" in scrypt:*) ;; *) echo "Password hash failed (password too short?)"; exit 1;; esac
CRON_SECRET=$(openssl rand -hex 24)
AUTH_SECRET=$(openssl rand -base64 48)
umask 077
cat > $APP/.env.local <<ENV
DATABASE_URL=postgres://accdrop:$DBPASS@127.0.0.1:5432/accdrop
AUTH_SECRET=$AUTH_SECRET
SITE_URL=https://$DOMAIN
CRON_SECRET=$CRON_SECRET
ADMIN_MOBILES=$ADMIN_MOBILES
ADMIN_PASSWORD_HASH=$HASH
CARD_NUMBER=$CARD_NUMBER
CARD_HOLDER=$CARD_HOLDER
CARD_BANK=$CARD_BANK
ENV
chown accdrop:accdrop $APP/.env.local
sudo -u accdrop npm ci
sudo -u accdrop npm run build

echo "== systemd =="
cat > /etc/systemd/system/accdrop.service <<UNIT
[Unit]
Description=AccDrop
After=network.target postgresql.service
[Service]
User=accdrop
WorkingDirectory=$APP
Environment=NODE_ENV=production
Environment=PORT=3000
EnvironmentFile=$APP/.env.local
ExecStart=/usr/bin/npm start -- -H 127.0.0.1
Restart=always
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload; systemctl enable --now accdrop; systemctl restart accdrop

echo "== Daily sync cron =="
cat > /etc/cron.d/accdrop <<CRON
30 3 * * * root curl -fsS -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/sync >/dev/null 2>&1
CRON
chmod 600 /etc/cron.d/accdrop

echo "== Nginx + firewall =="
cat > /etc/nginx/sites-available/accdrop <<NG
server {
  listen 80;
  server_name $DOMAIN www.$DOMAIN;
  client_max_body_size 10m;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }
}
NG
ln -sf /etc/nginx/sites-available/accdrop /etc/nginx/sites-enabled/accdrop
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
ufw allow OpenSSH; ufw allow 'Nginx Full'; ufw --force enable

sleep 5
echo "== Local check =="
curl -sI http://127.0.0.1:3000 | head -1
echo
echo "Done. Next: point DNS A records for $DOMAIN and www.$DOMAIN to this server's IP,"
echo "then run:  certbot --nginx -d $DOMAIN -d www.$DOMAIN -m $SSL_EMAIL --agree-tos --redirect -n"
