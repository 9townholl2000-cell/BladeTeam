# Blade Team

Сайт и личный кабинет для клуба единоборств Blade Team (Новосибирск). Учебный проект, автор Шеров Альхам, группа Пр-24.102, НАТК им. Б.С. Галушака.

На сайте: тренировки и расписание, цены, запись на пробное, тренер, галерея, мерч, отзывы, контакты.
Личный кабинет: тренер (оплаты, заявки, сообщения родителей, заказы мерча, загрузка разборов), спортсмен (абонемент, дневник веса с графиком, разборы), родитель (абонемент ребёнка, кнопки-статусы тренеру, галерея группы, заказ мерча).

## Быстрый старт (Windows, Docker Desktop)

1. Запустите Docker Desktop и дождитесь, пока он будет готов (иконка кита без ошибок).
2. Установите mkcert один раз: `winget install FiloSottile.mkcert`, затем перезапустите терминал.
3. В папке проекта создайте сертификат (нужен для HTTPS, без него nginx не стартует):
   `powershell -ExecutionPolicy Bypass -File deploy/scripts/gen-certs.ps1`
4. По желанию создайте `.env`: `copy .env.example .env` и заполните значения. Без `.env` сайт тоже запустится, но на демо-данных, без Supabase.
5. Запустите: `docker compose up -d --build`
6. Откройте https://bladeteam.localhost

## Структура

```
frontend/            статика сайта, отдаётся nginx
  index.html         публичный сайт
  cabinet.html       личный кабинет
  css/               base.css (общее), site.css, cabinet.css
  js/                api.js (запросы), ui.js (общие элементы), site.js
  js/cabinet/        app.js (вход и роли), coach.js, athlete.js, parent.js
  assets/            фото, постеры и видео клуба
backend/             API на Node.js + Express
  src/server.js      запуск
  src/app.js         маршруты /api и обработка ошибок
  src/auth.js        вход по телефону и PIN, подписанные токены, проверка ролей
  src/content.js     расписание, тарифы, отзывы, контакты
  src/routes/        public, athlete, parent, coach
  src/store/         supabase.js (база) и memory.js (демо-данные без базы)
  test/              тесты API (npm test)
sql/                 schema.sql, seed.sql, update_v6.sql для Supabase
```

Фронтенд ходит в API по адресам вида `/api/...`, поэтому работает и без Docker, и за nginx с HTTPS.

## Быстрый запуск без Docker

Нужен Node.js 20 или новее.

```bash
cd backend
npm install
npm run dev
```

Откройте http://localhost:3000. Без файла `.env` сервер работает на демо-данных в памяти, база не нужна.
Вход в кабинет: http://localhost:3000/cabinet.html. Спортсмены и родители регистрируются сами. В демо-режиме без базы есть готовые аккаунты (кнопки «Тренер», «Спортсмен», «Родитель»), пароль `1234`.

Тренер Магомед заводится заранее в таблице `users`. Пока у него нет своего пароля, он входит с паролем из `DEMO_PIN` и меняет его в кабинете (блок «Пароль»). Пустое значение `DEMO_PIN` отключает вход без пароля.

## Подключение Supabase

Создайте файл `.env` в корне проекта (тот же файл использует Docker) или в папке `backend/`:

```bash
cp .env.example .env     # Windows: copy .env.example .env, затем заполнить значения
cd backend && npm run check-db   # проверит, что в базе есть все нужные таблицы
```

| Переменная | Что это |
|---|---|
| `PORT` | порт API, по умолчанию 3000 |
| `SUPABASE_URL` | адрес проекта Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | ключ service_role, только на сервере |
| `DEMO_PIN` | пароль для пользователей без своего пароля (тренер из старой базы); пусто = отключить |
| `SESSION_SECRET` | секрет подписи токенов входа |

Для существующей базы клуба выполните в Supabase SQL Editor `sql/update_v6.sql` (посещаемость, соревнования, пароли, размер в заказах мерча). Для нового пустого проекта: `sql/schema.sql`, затем `sql/seed.sql`.

Ключ service_role даёт полный доступ к базе, поэтому его хранят только в `.env` на сервере. В git и в браузер он не попадает.

## Запуск в Docker с HTTPS

Docker Compose, nginx и HTTPS на https://bladeteam.localhost описаны в [deploy/README.md](deploy/README.md).

## Тесты

```bash
cd backend && npm test
```
