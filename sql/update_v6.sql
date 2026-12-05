-- Обновление базы для посещаемости, соревнований и регистрации.
-- Выполнить в Supabase → SQL Editor → New query → вставить весь файл → Run.
-- Скрипт можно запускать повторно, данные он не удаляет.

-- 1. Пароли пользователей и дата вступления спортсмена
ALTER TABLE users    ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS joined_on DATE;   -- NULL = с самого начала

-- 2. Проведённые тренировки (одна запись на группу и день)
CREATE TABLE IF NOT EXISTS training_sessions (
  id       SERIAL PRIMARY KEY,
  group_id INT NOT NULL REFERENCES training_groups(id) ON DELETE CASCADE,
  held_on  DATE NOT NULL,
  UNIQUE (group_id, held_on)
);

-- 3. Отметки: был спортсмен на тренировке или нет
CREATE TABLE IF NOT EXISTS attendance_marks (
  training_id INT NOT NULL REFERENCES training_sessions(id) ON DELETE CASCADE,
  athlete_id  INT NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  present     BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (training_id, athlete_id)
);

-- 4. Соревнования
CREATE TABLE IF NOT EXISTS competitions (
  id         SERIAL PRIMARY KEY,
  title      TEXT NOT NULL,
  discipline TEXT NOT NULL,           -- Панкратион | ММА | Джиу-джитсу | Боевое самбо
  event_date DATE NOT NULL,
  city       TEXT,
  note       TEXT
);

-- 5. Размер в заказах мерча (если ещё не добавлен)
ALTER TABLE merch_orders ADD COLUMN IF NOT EXISTS size TEXT;

-- Доступ только у сервера (ключ service_role)
ALTER TABLE training_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_marks  ENABLE ROW LEVEL SECURITY;
ALTER TABLE competitions      ENABLE ROW LEVEL SECURITY;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
