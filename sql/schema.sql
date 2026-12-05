-- Схема базы Blade Team для Supabase (PostgreSQL).
-- Восстановлена по запросам сервера: в старом проекте был только набор update-скриптов.
-- Нужна для нового пустого проекта Supabase. Существующую базу клуба трогать не нужно,
-- для неё достаточно sql/update_v5.sql.

CREATE TABLE IF NOT EXISTS roles (
  id    SERIAL PRIMARY KEY,
  code  TEXT UNIQUE NOT NULL,          -- coach | athlete | parent
  title TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id         SERIAL PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name  TEXT NOT NULL DEFAULT '',
  phone      TEXT UNIQUE NOT NULL,      -- формат +79001112233
  role_id    INT NOT NULL REFERENCES roles(id)
);

CREATE TABLE IF NOT EXISTS training_groups (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  age_category TEXT
);

CREATE TABLE IF NOT EXISTS athletes (
  id        SERIAL PRIMARY KEY,
  user_id   INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id INT REFERENCES users(id) ON DELETE SET NULL,
  group_id  INT REFERENCES training_groups(id)
);

CREATE TABLE IF NOT EXISTS tariffs (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  monthly_price NUMERIC(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id          SERIAL PRIMARY KEY,
  athlete_id  INT UNIQUE NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  tariff_id   INT REFERENCES tariffs(id),
  is_paid     BOOLEAN NOT NULL DEFAULT FALSE,
  valid_until DATE
);

CREATE TABLE IF NOT EXISTS weight_logs (
  id          SERIAL PRIMARY KEY,
  athlete_id  INT NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  weight_kg   NUMERIC(5, 1) NOT NULL CHECK (weight_kg BETWEEN 20 AND 300),
  logged_date TEXT NOT NULL             -- «дд.мм», как показывает график
);

CREATE TABLE IF NOT EXISTS video_categories (
  id   SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS micro_videos (
  id           SERIAL PRIMARY KEY,
  coach_id     INT REFERENCES users(id),
  category_id  INT REFERENCES video_categories(id),
  title        TEXT NOT NULL,
  duration_sec INT NOT NULL CHECK (duration_sec BETWEEN 1 AND 15),
  thumb_url    TEXT,
  video_url    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gallery_photos (
  id          SERIAL PRIMARY KEY,
  group_id    INT REFERENCES training_groups(id),
  uploaded_by INT REFERENCES users(id),
  title       TEXT NOT NULL,
  photo_url   TEXT NOT NULL,
  video_url   TEXT,
  taken_date  DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS merch_products (
  id        SERIAL PRIMARY KEY,
  name      TEXT NOT NULL,
  price     NUMERIC(10, 2) NOT NULL,
  image_url TEXT
);

CREATE TABLE IF NOT EXISTS merch_orders (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id),
  product_id INT NOT NULL REFERENCES merch_products(id),
  quantity   INT NOT NULL DEFAULT 1,
  size       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trial_requests (
  id         SERIAL PRIMARY KEY,
  guest_name TEXT NOT NULL,
  phone      TEXT NOT NULL,
  group_id   INT REFERENCES training_groups(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS parent_alerts (
  id          SERIAL PRIMARY KEY,
  parent_id   INT NOT NULL REFERENCES users(id),
  athlete_id  INT REFERENCES athletes(id),
  status_text TEXT NOT NULL,
  time_label  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Доступ к таблицам только у сервера (ключ service_role). Из браузера с anon-ключом ничего не прочитать.
DO $$
DECLARE t TEXT;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
