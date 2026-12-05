# Создаёт доверенный локальный сертификат для https://bladeteam.localhost (Windows)
# Нужен mkcert:  winget install FiloSottile.mkcert   (или choco install mkcert)
# Запуск из корня проекта:  powershell -ExecutionPolicy Bypass -File deploy/scripts/gen-certs.ps1

$ErrorActionPreference = "Stop"
$root = Resolve-Path "$PSScriptRoot\..\.."
$certs = Join-Path $root "certs"
New-Item -ItemType Directory -Force -Path $certs | Out-Null

mkcert -install
mkcert -cert-file "$certs\bladeteam.localhost.pem" `
       -key-file  "$certs\bladeteam.localhost-key.pem" `
       bladeteam.localhost localhost 127.0.0.1 ::1

Write-Host "Готово: сертификаты лежат в $certs (папка в .gitignore)"
