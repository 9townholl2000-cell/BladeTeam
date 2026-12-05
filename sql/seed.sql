-- Демо-данные для пустой базы (после schema.sql). Те же, что в backend/src/store/seed.js.
INSERT INTO roles (code, title) VALUES ('coach', 'Тренер'), ('athlete', 'Спортсмен'), ('parent', 'Родитель');

INSERT INTO training_groups (name, age_category) VALUES ('Взрослая группа ММА', 'взрослые'), ('Детская группа ММА', 'дети');

INSERT INTO users (first_name, last_name, phone, role_id) VALUES
  ('Магомед', 'Цечоев', '+79001112233', (SELECT id FROM roles WHERE code = 'coach')),
  ('Артём', 'Волков', '+79002223344', (SELECT id FROM roles WHERE code = 'athlete')),
  ('Ирина', 'Соколова', '+79003334455', (SELECT id FROM roles WHERE code = 'parent')),
  ('Миша', 'Соколов', '+79004445566', (SELECT id FROM roles WHERE code = 'athlete')),
  ('Денис', 'Карпов', '+79005556677', (SELECT id FROM roles WHERE code = 'athlete'));

INSERT INTO athletes (user_id, parent_id, group_id) VALUES (2, NULL, 1), (4, 3, 2), (5, NULL, 1);

INSERT INTO tariffs (name, monthly_price) VALUES ('Детская группа ММА', 5500), ('Взрослая группа ММА', 5500);

INSERT INTO subscriptions (athlete_id, tariff_id, is_paid, valid_until) VALUES
  (1, 2, TRUE, '2026-12-31'), (2, 1, TRUE, '2026-12-20'), (3, 2, FALSE, '2026-11-30');

INSERT INTO weight_logs (athlete_id, weight_kg, logged_date) VALUES
  (1, 79.4, '06.11'), (1, 78.8, '13.11'), (1, 78.1, '20.11'), (1, 77.6, '27.11'), (1, 77.0, '04.12');

INSERT INTO video_categories (name) VALUES ('Борьба'), ('Ударка'), ('Партер'), ('Ошибки');

INSERT INTO micro_videos (coach_id, category_id, title, duration_sec, thumb_url, video_url) VALUES
  (1, 1, 'Выход от плотного захвата у клетки', 12, '/assets/img/posters/razbor-12s.jpg', '/assets/video/razbor-12s.mp4'),
  (1, 1, 'Подхват под две ноги', 15, '/assets/img/posters/razbor-15s.jpg', '/assets/video/razbor-15s.mp4');

INSERT INTO gallery_photos (group_id, uploaded_by, title, photo_url, video_url, taken_date) VALUES
  (2, 1, 'Тренировка малышей', '/assets/img/posters/kids-training.jpg', '/assets/video/kids-training.mp4', '2026-11-28'),
  (2, 1, 'Проход в ноги для малышей', '/assets/img/posters/kids-razbor.jpg', '/assets/video/kids-razbor.mp4', '2026-11-21'),
  (1, 1, 'Персональная тренировка', '/assets/img/posters/personal-adult.jpg', '/assets/video/personal-adult.mp4', '2026-11-19'),
  (1, 1, 'Группа ММА Blade Team', '/assets/img/group.jpg', NULL, '2026-11-14');

INSERT INTO merch_products (name, price, image_url) VALUES
  ('Клубное худи', 5500, '/assets/img/merch/hoodie.jpg'),
  ('Футболка оверсайз', 2700, '/assets/img/merch/tshirt.jpg');
