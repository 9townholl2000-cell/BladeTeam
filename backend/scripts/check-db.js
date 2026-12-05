// Проверка базы Supabase: `npm run check-db`
// Показывает, каких таблиц и колонок не хватает новому сайту, и что делать.
const config = require('../src/config');
const { createClient } = require('@supabase/supabase-js');

const NEED = {
  roles: ['id', 'code'],
  users: ['id', 'first_name', 'last_name', 'phone', 'password_hash'],
  training_groups: ['id', 'name'],
  athletes: ['id', 'user_id', 'parent_id', 'group_id', 'joined_on'],
  training_sessions: ['id', 'group_id', 'held_on'],
  attendance_marks: ['training_id', 'athlete_id', 'present'],
  competitions: ['id', 'title', 'discipline', 'event_date', 'city', 'note'],
  subscriptions: ['athlete_id', 'is_paid', 'valid_until'],
  weight_logs: ['athlete_id', 'weight_kg', 'logged_date'],
  video_categories: ['id', 'name'],
  micro_videos: ['id', 'category_id', 'title', 'duration_sec', 'thumb_url', 'video_url'],
  gallery_photos: ['id', 'group_id', 'title', 'photo_url', 'video_url', 'taken_date'],
  merch_products: ['id', 'name', 'price', 'image_url'],
  merch_orders: ['id', 'user_id', 'product_id', 'quantity', 'size'],
  trial_requests: ['id', 'guest_name', 'phone', 'group_id'],
  parent_alerts: ['id', 'parent_id', 'athlete_id', 'status_text', 'time_label']
};

(async () => {
  if (config.storeMode !== 'supabase') {
    console.log('Нет SUPABASE_URL или SUPABASE_SERVICE_ROLE_KEY в .env, проверять нечего.');
    process.exit(1);
  }
  const db = createClient(config.supabaseUrl, config.supabaseKey, { auth: { persistSession: false } });
  let problems = 0;
  for (const [table, cols] of Object.entries(NEED)) {
    const { data, error } = await db.from(table).select(cols.join(',')).limit(1);
    if (error) {
      problems++;
      console.log(`✗ ${table}: ${error.message}`);
    } else {
      console.log(`✓ ${table} (${data.length ? 'есть данные' : 'пусто'})`);
    }
  }
  const { data: users } = await db.from('users').select('first_name, last_name, phone, roles(code)').limit(10);
  if (users?.length) {
    console.log('\nВход в кабинет (PIN из DEMO_PIN):');
    users.forEach(u => console.log(`  ${u.roles?.code || '?'}: ${u.first_name} ${u.last_name}, ${u.phone}`));
  }
  console.log(problems
    ? '\nЕсть проблемы. Выполните sql/update_v6.sql в Supabase → SQL Editor и запустите проверку ещё раз.'
    : '\nБаза подходит для нового сайта.');
  process.exit(problems ? 1 : 0);
})().catch(err => { console.error('Не удалось подключиться к Supabase:', err.message); process.exit(1); });
