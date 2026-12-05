// Все настройки сервера в одном месте. Значения берутся только из переменных окружения.
const fs = require('fs');
const path = require('path');

// Локально читаем backend/.env или общий .env в корне проекта (тот же, что для Docker).
// В контейнере переменные уже пришли из docker compose, файлов там нет.
const envFile = [path.join(__dirname, '..', '.env'), path.join(__dirname, '..', '..', '.env')].find(f => fs.existsSync(f));
if (envFile && typeof process.loadEnvFile === 'function') process.loadEnvFile(envFile);

const env = process.env;

const config = {
  port: Number(env.PORT) || 3000,
  supabaseUrl: env.SUPABASE_URL || '',
  // Старое имя SUPABASE_KEY поддерживается, чтобы не ломать прежний .env
  supabaseKey: env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_KEY || '',
  // PIN для пользователей без пароля (тренер из старой базы, демо). Пустое значение отключает такой вход
  demoPin: env.DEMO_PIN !== undefined ? env.DEMO_PIN : '1234',
  sessionSecret: env.SESSION_SECRET || '',
  sessionTtlHours: 12,
  uploadsDir: env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads'),
  maxVideoMb: 60,
  // Без Docker бэкенд сам отдаёт папку frontend/, в продакшене это делает nginx
  serveFrontend: env.SERVE_FRONTEND === '1' || env.NODE_ENV !== 'production'
};

// Без Supabase сервер работает на демо-данных в памяти (удобно для проверки и защиты проекта офлайн)
config.storeMode = config.supabaseUrl && config.supabaseKey ? 'supabase' : 'memory';

module.exports = config;
