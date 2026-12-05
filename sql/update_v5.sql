-- Для существующей базы клуба (после update_v4.sql из старого проекта).
-- 1. Размер в заказах мерча
ALTER TABLE merch_orders ADD COLUMN IF NOT EXISTS size TEXT;

-- 2. Новые пути к файлам: /img → /assets/img, /videos → /assets/video
--    (сервер умеет переводить старые пути сам, скрипт просто наводит порядок)
UPDATE micro_videos   SET thumb_url = replace(thumb_url, '/img/', '/assets/img/')  WHERE thumb_url LIKE '/img/%';
UPDATE micro_videos   SET video_url = replace(video_url, '/videos/', '/assets/video/') WHERE video_url LIKE '/videos/%';
UPDATE gallery_photos SET photo_url = replace(photo_url, '/img/', '/assets/img/')  WHERE photo_url LIKE '/img/%';
UPDATE gallery_photos SET video_url = replace(video_url, '/videos/', '/assets/video/') WHERE video_url LIKE '/videos/%';
UPDATE merch_products SET image_url = replace(image_url, '/img/', '/assets/img/')  WHERE image_url LIKE '/img/%';

-- 3. Категория «Партер» для разборов
INSERT INTO video_categories (name) SELECT 'Партер' WHERE NOT EXISTS (SELECT 1 FROM video_categories WHERE name = 'Партер');
