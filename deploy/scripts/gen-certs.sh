#!/usr/bin/env sh
# Создаёт сертификат для https://bladeteam.localhost (macOS / Linux / CI)
# Если установлен mkcert — сертификат будет доверенным (замок в браузере).
# Иначе — самоподписанный через openssl (браузер покажет предупреждение).
set -e
cd "$(dirname "$0")/../.."
mkdir -p certs
CERT=certs/bladeteam.localhost.pem
KEY=certs/bladeteam.localhost-key.pem

if command -v mkcert >/dev/null 2>&1; then
  mkcert -install
  mkcert -cert-file "$CERT" -key-file "$KEY" bladeteam.localhost localhost 127.0.0.1 ::1
else
  echo "mkcert не найден — создаю самоподписанный сертификат через openssl"
  openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
    -keyout "$KEY" -out "$CERT" \
    -subj "/CN=bladeteam.localhost" \
    -addext "subjectAltName=DNS:bladeteam.localhost,DNS:localhost,IP:127.0.0.1"
fi
echo "Готово: $CERT и $KEY (папка certs/ в .gitignore)"
