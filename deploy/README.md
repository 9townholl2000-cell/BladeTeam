# Blade Team: запуск в Docker (Compose + nginx + HTTPS)

Сайт открывается по адресу https://bladeteam.localhost

## Быстрый старт (Windows, Docker Desktop)

1. Запустите Docker Desktop и дождитесь, пока он будет готов (иконка кита без ошибок).
2. Установите mkcert один раз: `winget install FiloSottile.mkcert`, затем перезапустите терминал.
3. В папке проекта создайте сертификат (нужен для HTTPS, без него nginx не стартует):
   `powershell -ExecutionPolicy Bypass -File deploy/scripts/gen-certs.ps1`
4. По желанию создайте `.env`: `copy .env.example .env` и заполните значения. Без `.env` сайт тоже запустится, но на демо-данных, без Supabase.
5. Запустите: `docker compose up -d --build`
6. Откройте https://bladeteam.localhost

## 1. Архитектура

```
                    ┌───────────────────────────── docker network "web" ─────────────────────────────┐
                    │                                                                                │
 Браузер ──HTTPS──▶ │  nginx (443, TLS)  ──/──────▶  frontend (nginx, :80, статика)                  │
 (80 → 301 на 443)  │  reverse proxy     ──/api/──▶  backend  (Node.js/Express, :3000)  ──▶ Supabase │
                    │                                   │                                  (Postgres)│
                    │                                   └── volume "uploads" (видеоразборы)           │
                    └────────────────────────────────────────────────────────────────────────────────┘
```

Наружу открыты только порты 80 и 443 контейнера nginx. Frontend и backend доступны лишь внутри сети docker.
База данных — облачный Supabase (Postgres), отдельного контейнера БД нет.

## 2. Сервисы

| Сервис | Технология | Внутренний порт | Прод-сервер |
|---|---|---|---|
| nginx | nginx 1.27-alpine, reverse proxy + TLS | 80, 443 (опубликованы) | сам nginx (на реальном сервере — с сертификатом Let's Encrypt) |
| frontend | статика (HTML/CSS/JS) в nginx:alpine | 80 | nginx |
| backend | Node.js 22 + Express | 3000 | Node.js (`node server.js`) за nginx |
| база данных | Supabase (Postgres, облако) | — (HTTPS API) | Supabase |

## 3. Переменные окружения и секреты (только имена)

Хранятся в файле `.env` (в git не попадает, шаблон — `.env.example`):

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` — секрет, только на сервере, во frontend не передаётся
- `DEMO_PIN`
- `SESSION_SECRET`

Сервисные (задаются в `docker-compose.yml`, не секреты): `PORT`, `NODE_ENV`.

Сертификаты лежат в папке `certs/` (в git не попадает): `bladeteam.localhost.pem`, `bladeteam.localhost-key.pem`.

## 4. Запуск и остановка

Требуется Docker Desktop (Compose v2) и [mkcert](https://github.com/FiloSottile/mkcert).

```bash
# 1) окружение
cp .env.example .env            # Windows: copy .env.example .env  → заполнить значения

# 2) сертификат (один раз)
#    Windows (PowerShell):
powershell -ExecutionPolicy Bypass -File deploy/scripts/gen-certs.ps1
#    macOS / Linux:
sh deploy/scripts/gen-certs.sh

# 3) запуск
docker compose up -d --build

# проверка
docker compose ps
```

Открыть: https://bladeteam.localhost

```bash
docker compose logs -f          # логи
docker compose down             # остановка (данные uploads сохраняются)
docker compose down -v          # остановка + удаление volume uploads
```

Домен `*.localhost` браузеры (Chrome, Edge, Firefox) сами направляют на 127.0.0.1, записи в `hosts` обычно не нужны. Если не открывается, добавьте `127.0.0.1 bladeteam.localhost` в hosts.

## 5. Скриншоты (папка `deploy/screenshots/`)

Скриншоты для отчёта, имена файлов такие:

- [ ] `01-docker-compose-ps.png` — вывод `docker compose ps`
- [ ] `02-site-https.png` — https://bladeteam.localhost с замком в адресной строке
- [ ] `03-network-api.png` — DevTools → Network: запрос `/api/...` (например `/api/health`) и заголовки ответа
- [ ] `04-docker-desktop.png` — список контейнеров в Docker Desktop с открытыми портами
- [ ] `05-github-actions.png` — (доп. задание) успешный запуск workflow CI

![docker compose ps](screenshots/01-docker-compose-ps.png)
![сайт по HTTPS](screenshots/02-site-https.png)
![Network](screenshots/03-network-api.png)
![Docker Desktop](screenshots/04-docker-desktop.png)
![GitHub Actions](screenshots/05-github-actions.png)

## 6. Ошибки при выполнении и как их устранили

| Ошибка | Причина | Решение |
|---|---|---|
| `429 Too Many Requests` при `docker pull` образа nginx | лимит анонимных загрузок Docker Hub | войти `docker login` или повторить позже / подтянуть образ из зеркала |
| `SELF_SIGNED_CERT_IN_CHAIN` при `npm install` внутри сборки образа | сеть с перехватом TLS (корпоративный/учебный прокси) | выполнять сборку вне такой сети; в учебной сети добавить корневой сертификат прокси в сборку |
| `MODULE_NOT_FOUND` в контейнере backend | `node_modules` не попали в образ (`.dockerignore`) | зависимости ставятся в `Dockerfile` командой `npm ci`, а не копируются с хоста |
| `"/nginx.conf": not found` при сборке frontend | файл `nginx.conf` был в `frontend/.dockerignore`, а Dockerfile его копирует | убрать `nginx.conf` из `.dockerignore` |
| Браузер: «Подключение не защищено» | сертификат не доверенный (самоподписанный) | сгенерировать через `mkcert -install` (скрипты `deploy/scripts/gen-certs.*`) |
| `env file ...\.env not found` при `docker compose up` | в compose был обязательный `env_file`, а `.env` ещё не создан | `env_file` сделан необязательным (`required: false`) или `copy .env.example .env` |
| nginx не стартует: нет файла сертификата | не создана папка `certs/` | запустить `gen-certs` до `docker compose up` |
| nginx ждёт backend и не поднимается | у backend не проходит healthcheck `/api/health` | `docker compose logs backend`, проверить `.env` |

## 7. Что изменить, чтобы опубликовать проект на реальном сервере

1. Взять VPS с публичным IP, установить Docker и Compose, открыть порты 80 и 443 (firewall).
2. Купить домен и направить A-запись на IP сервера; в `nginx/nginx.conf` заменить `bladeteam.localhost` на настоящий домен.
3. Вместо mkcert получить настоящий сертификат Let's Encrypt (certbot или Caddy/traefik с автоматическим TLS) и подключить его в nginx; настроить автопродление.
4. Создать `.env` на сервере вручную (не из git), использовать длинные уникальные `SESSION_SECRET`, `DEMO_PIN` отключить/сменить, ключ `SUPABASE_SERVICE_ROLE_KEY` хранить только на сервере.
5. Убрать публикацию лишних портов, оставить 80/443; включить `restart: unless-stopped` (уже есть) и настроить резервное копирование volume `uploads`.
6. Для деплоя — собирать образы в CI, публиковать в реестр (GHCR) и на сервере делать `docker compose pull && docker compose up -d`.
7. Ограничить CORS и заголовки безопасности (HSTS уже включён), настроить логи и мониторинг.

## 8. Дополнительное задание: GitHub Actions

Workflow `.github/workflows/ci.yml` на каждый push: проверяет, что `.env`, ключи и сертификаты не в репозитории, собирает проект, поднимает compose, проверяет сайт и API по HTTPS. Скриншот успешного запуска — вкладка **Actions** на GitHub.

## 9. Проверка перед сдачей

```bash
git status
git ls-files | grep -E '\.env$|\.pem$|\.key$|^certs/'   # должно быть пусто
```
