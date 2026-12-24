#!/usr/bin/env bash
# Déploiement de Timer par INSUFFLE sur le VPS (à lancer en root).
#   curl -fsSL -o /tmp/deploy.sh https://raw.githubusercontent.com/ylureault/Timer/claude/refonte-insuffle-0x4Rz/deploy/deploy.sh && sudo bash /tmp/deploy.sh
set -euo pipefail

BRANCHE="${BRANCHE:-claude/refonte-insuffle-0x4Rz}"
APP_DIR="${APP_DIR:-/opt/timer}"
DOMAINE="timer.insuffle.com"
STAMP="$(date +%Y%m%d-%H%M%S)"

# Une version tourne déjà ? On met à jour celle-là, là où elle est : c'est à cet
# endroit que se trouve la base des timers.
command -v ss >/dev/null || apt-get install -y -qq iproute2 >/dev/null
PID="$(ss -ltnp 'sport = :3000' 2>/dev/null | grep -oP 'pid=\K[0-9]+' | head -1 || true)"
if [ -n "$PID" ]; then
  CWD="$(readlink "/proc/$PID/cwd" || true)"
  if [ -f "$CWD/../backend/server.js" ] && [ -d "$CWD/../.git" ]; then
    APP_DIR="$(cd "$CWD/.." && pwd)"
  elif [ -f "$CWD/backend/server.js" ] && [ -d "$CWD/.git" ]; then
    APP_DIR="$CWD"
  else
    echo "!! Le port 3000 est occupé par autre chose (dossier : ${CWD:-inconnu}). Rien n'a été modifié."
    echo "   Si c'est bien le timer (Docker, copie sans git), relancez avec APP_DIR=/son/dossier après l'avoir arrêté."
    exit 1
  fi
  echo "==> Installation existante : $APP_DIR"
fi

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
  git config --global --add safe.directory "$APP_DIR"
  mkdir -p "/root/timer-sauvegarde-$STAMP"
  cp -a "$APP_DIR"/backend/timer_v2.db* "/root/timer-sauvegarde-$STAMP/" 2>/dev/null || true
  AVANT="$(git -C "$APP_DIR" rev-parse HEAD)"
  if ! git -C "$APP_DIR" diff --quiet HEAD; then
    git -C "$APP_DIR" diff HEAD > "/root/timer-sauvegarde-$STAMP/modifs-locales.patch"
  fi
  git -C "$APP_DIR" fetch origin "$BRANCHE"
  git -C "$APP_DIR" checkout -f -B "$BRANCHE" FETCH_HEAD
  echo "   $AVANT -> $(git -C "$APP_DIR" rev-parse --short HEAD)"
else
  git clone -b "$BRANCHE" https://github.com/ylureault/Timer.git "$APP_DIR"
fi

PROPRIO="$(stat -c %U:%G "$APP_DIR")"

echo "==> Installation + build (l'ancienne version reste en ligne pendant ce temps)"
cd "$APP_DIR"
npm run install:all
npm run build
test -f frontend/dist/app.html

# Rend les fichiers à leur propriétaire : le backend doit pouvoir écrire sa base.
chown -R "$PROPRIO" "$APP_DIR"

echo "==> Redémarrage du backend (instance unique)"
NOM_PM2=""
[ -n "$PID" ] && NOM_PM2="$(pm2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const p=JSON.parse(s.slice(s.indexOf("["))).find(p=>String(p.pid)===process.argv[1]);if(p)console.log(p.name)}catch{}})' "$PID" || true)"
UNITE=""
[ -n "$PID" ] && UNITE="$(grep -oP '[^/]+\.service' "/proc/$PID/cgroup" 2>/dev/null | tail -1 || true)"
if [ -n "$NOM_PM2" ]; then
  pm2 restart "$NOM_PM2"
elif [ -n "$UNITE" ] && ! echo "$UNITE" | grep -qE '^(pm2|ssh|user@|session)'; then
  systemctl restart "$UNITE"
else
  if [ -n "$PID" ]; then kill "$PID"; sleep 4; fi
  # Un superviseur d'un autre utilisateur a pu le relancer aussitôt, avec le
  # nouveau code : dans ce cas il ne faut surtout pas en démarrer un second.
  if [ -z "$(ss -ltnH 'sport = :3000')" ]; then
    pm2 delete timer >/dev/null 2>&1 || true
    PORT=3000 WS_PORT=3001 pm2 start backend/server.js --name timer --cwd "$APP_DIR/backend"
    pm2 save >/dev/null
    pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true
  fi
fi
for _ in $(seq 20); do curl -fsS http://127.0.0.1:3000/api/health 2>/dev/null && break; sleep 1; done
echo

if curl -fsS "https://$DOMAINE/api/health" >/dev/null 2>&1; then
  echo "==> nginx : déjà bien réglé, rien à changer"
else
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
fi

echo "==> Vérification"
if ! curl -fsS "https://$DOMAINE/api/health" | grep -q '"version":"3.1.0"'; then
  echo "!! Le site ne répond pas avec la version 3.1.0. Sauvegarde : /root/timer-sauvegarde-$STAMP"; exit 1
fi
curl -fsS "https://$DOMAINE/" | grep -o '<title>[^<]*</title>'
echo "OK. Sauvegarde de la base : /root/timer-sauvegarde-$STAMP"
