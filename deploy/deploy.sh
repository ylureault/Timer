#!/usr/bin/env bash
# Déploiement de Timer par INSUFFLE sur le VPS (à lancer en root).
#   curl -fsSL https://raw.githubusercontent.com/ylureault/Timer/claude/refonte-insuffle-0x4Rz/deploy/deploy.sh | sudo bash
set -euo pipefail

BRANCHE="${BRANCHE:-claude/refonte-insuffle-0x4Rz}"
APP_DIR="${APP_DIR:-/opt/timer}"
DOMAINE="timer.insuffle.com"
STAMP="$(date +%Y%m%d-%H%M%S)"

echo "==> Prérequis (git, Node 22, outils de build, pm2)"
apt-get update -qq
apt-get install -y -qq git curl python3 make g++ nginx >/dev/null
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 18 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi
command -v pm2 >/dev/null || npm install -g pm2 >/dev/null

echo "==> Code (branche $BRANCHE) dans $APP_DIR"
if [ -d "$APP_DIR/.git" ]; then
  [ -f "$APP_DIR/backend/timer_v2.db" ] && cp "$APP_DIR/backend/timer_v2.db" "/root/timer_v2.db.$STAMP.bak"
  git -C "$APP_DIR" fetch origin "$BRANCHE"
  git -C "$APP_DIR" checkout -B "$BRANCHE" "origin/$BRANCHE"
  git -C "$APP_DIR" reset --hard "origin/$BRANCHE"
else
  git clone -b "$BRANCHE" https://github.com/ylureault/Timer.git "$APP_DIR"
fi

echo "==> Installation + build"
cd "$APP_DIR"
npm run install:all
npm run build
test -f frontend/dist/index.html

echo "==> Backend (instance unique, pm2)"
pm2 delete timer >/dev/null 2>&1 || true
PORT=3000 WS_PORT=3001 pm2 start backend/server.js --name timer --cwd "$APP_DIR/backend"
pm2 save >/dev/null
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true
sleep 2
curl -fsS http://127.0.0.1:3000/api/health && echo

echo "==> nginx"
mkdir -p "/root/nginx-backup-$STAMP"
cp -a /etc/nginx/sites-enabled /etc/nginx/conf.d "/root/nginx-backup-$STAMP/" 2>/dev/null || true
# désactive les anciens vhosts qui servaient la vieille version statique
for f in $(grep -rl "server_name[^;]*$DOMAINE" /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null || true); do
  if grep -E "server_name" "$f" | grep -vq "$DOMAINE"; then
    echo "!! $f sert aussi d'autres domaines : retirez-y à la main le bloc $DOMAINE puis relancez."; exit 1
  fi
  echo "   ancien vhost désactivé : $f"; rm -f "$f"
done
if [ ! -f "/etc/letsencrypt/live/$DOMAINE/fullchain.pem" ]; then
  apt-get install -y -qq certbot >/dev/null
  systemctl stop nginx || true
  certbot certonly --standalone -d "$DOMAINE" --non-interactive --agree-tos --register-unsafely-without-email
fi
cp "$APP_DIR/deploy/nginx-timer.conf" "/etc/nginx/sites-available/$DOMAINE"
ln -sf "/etc/nginx/sites-available/$DOMAINE" "/etc/nginx/sites-enabled/$DOMAINE"
nginx -t
systemctl restart nginx

echo "==> Vérification"
curl -fsS "https://$DOMAINE/api/health" && echo
curl -fsS "https://$DOMAINE/" | grep -o '<title>[^<]*</title>'
echo "OK — sauvegardes : /root/nginx-backup-$STAMP  /root/timer_v2.db.$STAMP.bak"
