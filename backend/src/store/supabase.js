// Работа с базой Supabase. Клиент создаётся с ключом service_role, поэтому этот файл
// выполняется только на сервере, ключ никогда не уходит в браузер.
const { createClient } = require('@supabase/supabase-js');
const config = require('../config');

const db = createClient(config.supabaseUrl, config.supabaseKey, { auth: { persistSession: false } });

// Supabase возвращает { data, error }: превращаем error в исключение
const q = async promise => {
  const { data, error } = await promise;
  if (error) throw new Error(`Supabase: ${error.message}`);
  return data;
};
const fullName = u => (u ? `${u.first_name} ${u.last_name}`.trim() : '');

// В базе старого сайта файлы лежали в /img и /videos, в новом фронтенде они в /assets
const asset = url => (url || null) && url.replace(/^\/img\//, '/assets/img/').replace(/^\/videos\//, '/assets/video/');

// Собирает пользователя из строки users. select('*') читает password_hash, даже если колонку добавили позже
async function buildUser(u) {
  if (!u) return null;
  const r = await q(db.from('roles').select('code').eq('id', u.role_id).maybeSingle());
  const role = r?.code;
  let athleteId = null;
  if (role === 'athlete' || role === 'parent') {
    const a = await q(db.from('athletes').select('id').eq(role === 'athlete' ? 'user_id' : 'parent_id', u.id).order('id').limit(1).maybeSingle());
    athleteId = a?.id ?? null;
  }
  return { id: u.id, name: fullName(u), role, athleteId, passwordHash: u.password_hash || null };
}

async function findUserByPhone(phone) {
  // В базе телефон мог быть записан как +7..., 8... или без плюса
  const digits = phone.replace(/\D/g, '');
  const variants = [phone, digits, `8${digits.slice(1)}`];
  const rows = await q(db.from('users').select('*').in('phone', variants).limit(1));
  return buildUser(rows[0]);
}

async function findUserById(id) {
  return buildUser(await q(db.from('users').select('*').eq('id', id).maybeSingle()));
}

async function createUser({ firstName, lastName, phone, role, passwordHash }) {
  const r = await q(db.from('roles').select('id').eq('code', role).maybeSingle());
  if (!r) throw new Error(`В таблице roles нет роли «${role}»`);
  const row = { first_name: firstName, last_name: lastName, phone, role_id: r.id };
  if (passwordHash) row.password_hash = passwordHash;
  const [u] = await q(db.from('users').insert([row]).select('id'));
  return u.id;
}

async function createAthlete({ userId, parentId = null, groupId }) {
  const row = { user_id: userId, parent_id: parentId, group_id: groupId };
  let res = await db.from('athletes').insert([{ ...row, joined_on: new Date().toISOString().slice(0, 10) }]).select('id');
  if (res.error && /joined_on/.test(res.error.message)) res = await db.from('athletes').insert([row]).select('id');
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.data[0].id;
}

async function setPassword(userId, passwordHash) {
  await q(db.from('users').update({ password_hash: passwordHash }).eq('id', userId));
}

// Названия групп читаем отдельным запросом: так не зависим от имён внешних ключей в базе
async function groupNames() {
  const rows = await q(db.from('training_groups').select('id, name'));
  return new Map(rows.map(g => [g.id, g.name]));
}

async function userNames(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const rows = await q(db.from('users').select('id, first_name, last_name').in('id', unique));
  return new Map(rows.map(u => [u.id, fullName(u)]));
}

async function getAthlete(athleteId) {
  if (!athleteId) return null;
  const a = await q(db.from('athletes').select('id, user_id, group_id').eq('id', athleteId).maybeSingle());
  if (!a) return null;
  const [groups, names] = await Promise.all([groupNames(), userNames([a.user_id])]);
  return { id: a.id, groupId: a.group_id, name: names.get(a.user_id) || '', group: groups.get(a.group_id) || '' };
}

async function getSubscription(athleteId) {
  const s = await q(db.from('subscriptions').select('is_paid, valid_until').eq('athlete_id', athleteId).maybeSingle());
  return { paid: !!s?.is_paid, validUntil: s?.valid_until || null };
}

async function listSubscriptions() {
  const [athletes, subs] = await Promise.all([
    q(db.from('athletes').select('id, user_id, group_id').order('id')),
    q(db.from('subscriptions').select('athlete_id, is_paid, valid_until'))
  ]);
  const byAthlete = new Map(subs.map(x => [x.athlete_id, x]));
  const names = await userNames(athletes.map(a => a.user_id));
  return athletes.map(a => {
    const sub = byAthlete.get(a.id);
    return { athleteId: a.id, name: names.get(a.user_id) || `Спортсмен #${a.id}`, groupId: a.group_id, paid: !!sub?.is_paid, validUntil: sub?.valid_until || null };
  });
}

async function togglePayment(athleteId) {
  const s = await q(db.from('subscriptions').select('is_paid').eq('athlete_id', athleteId).maybeSingle());
  if (s) {
    await q(db.from('subscriptions').update({ is_paid: !s.is_paid }).eq('athlete_id', athleteId));
    return { paid: !s.is_paid };
  }
  const a = await q(db.from('athletes').select('id').eq('id', athleteId).maybeSingle());
  if (!a) return null;
  await q(db.from('subscriptions').insert([{ athlete_id: athleteId, is_paid: true }]));
  return { paid: true };
}

async function listVideos() {
  const [rows, cats] = await Promise.all([
    q(db.from('micro_videos').select('*').order('id', { ascending: false })),
    q(db.from('video_categories').select('id, name'))
  ]);
  return rows.map(v => ({ id: v.id, title: v.title, duration: v.duration_sec, thumb: asset(v.thumb_url), video: asset(v.video_url), tag: cats.find(c => c.id === v.category_id)?.name || 'ММА' }));
}

async function addVideo({ coachId, tag, title, duration, url }) {
  const cat = await q(db.from('video_categories').select('id').eq('name', tag).maybeSingle());
  await q(db.from('micro_videos').insert([{ coach_id: coachId, category_id: cat?.id ?? 1, title, duration_sec: duration, thumb_url: '', video_url: url }]));
}

async function listWeights(athleteId) {
  const rows = await q(db.from('weight_logs').select('logged_date, weight_kg').eq('athlete_id', athleteId).order('id'));
  return rows.map(w => ({ date: w.logged_date, weight: Number(w.weight_kg) }));
}

async function addWeight(athleteId, weight, date) {
  await q(db.from('weight_logs').insert([{ athlete_id: athleteId, weight_kg: weight, logged_date: date }]));
}

async function listGallery({ groupId } = {}) {
  let query = db.from('gallery_photos').select('*').order('taken_date', { ascending: false });
  if (groupId) query = query.eq('group_id', groupId);
  const [rows, groups] = await Promise.all([q(query), groupNames()]);
  return rows.map(g => ({ id: g.id, groupId: g.group_id, group: groups.get(g.group_id) || '', title: g.title, photo: asset(g.photo_url), video: asset(g.video_url), date: g.taken_date }));
}

async function listMerch() {
  const rows = await q(db.from('merch_products').select('id, name, price, image_url').order('id'));
  return rows.map(m => ({ id: m.id, name: m.name, price: Number(m.price), image: asset(m.image_url) }));
}

async function createMerchOrder(userId, productId, size) {
  // Колонка size появляется после sql/update_v6.sql; без неё заказ сохраняется без размера
  const { error } = await db.from('merch_orders').insert([{ user_id: userId, product_id: productId, quantity: 1, size }]);
  if (error && /size/.test(error.message)) return createMerchOrderWithoutSize(userId, productId);
  if (error) throw new Error(`Supabase: ${error.message}`);
}

async function createMerchOrderWithoutSize(userId, productId) {
  await q(db.from('merch_orders').insert([{ user_id: userId, product_id: productId, quantity: 1 }]));
}

async function listMerchOrders() {
  const rows = await q(db.from('merch_orders').select('*').order('id', { ascending: false }).limit(20));
  const [names, products] = await Promise.all([userNames(rows.map(o => o.user_id)), listMerch()]);
  return rows.map(o => ({ who: names.get(o.user_id) || '', item: products.find(p => p.id === o.product_id)?.name || '', size: o.size || null, qty: o.quantity }));
}

async function createTrial({ name, phone, groupId }) {
  await q(db.from('trial_requests').insert([{ guest_name: name, phone, group_id: groupId }]));
}

async function listTrials() {
  const [rows, groups] = await Promise.all([q(db.from('trial_requests').select('*').order('id', { ascending: false }).limit(20)), groupNames()]);
  return rows.map(t => ({ name: t.guest_name, phone: t.phone, group: groups.get(t.group_id) || '' }));
}

async function listAlerts({ parentId } = {}) {
  let query = db.from('parent_alerts').select('*').order('id', { ascending: false }).limit(20);
  if (parentId) query = query.eq('parent_id', parentId);
  const rows = await q(query);
  const names = await userNames(rows.map(a => a.parent_id));
  return rows.map(a => ({ status: a.status_text, time: a.time_label, from: names.get(a.parent_id) || '' }));
}

async function addAlert({ parentId, athleteId, text, time }) {
  await q(db.from('parent_alerts').insert([{ parent_id: parentId, athlete_id: athleteId, status_text: text, time_label: time }]));
}

// Посещаемость
async function listGroupAthletes(groupId) {
  const athletes = await q(db.from('athletes').select('id, user_id').eq('group_id', groupId).order('id'));
  const names = await userNames(athletes.map(a => a.user_id));
  return athletes.map(a => ({ athleteId: a.id, name: names.get(a.user_id) || `Спортсмен #${a.id}` }));
}

// Тренировки группы спортсмена с отметкой «был / не был» (только после вступления в клуб)
async function listAttendance(athleteId) {
  const a = await q(db.from('athletes').select('*').eq('id', athleteId).maybeSingle());
  if (!a?.group_id) return [];
  let query = db.from('training_sessions').select('id, held_on').eq('group_id', a.group_id).order('held_on');
  if (a.joined_on) query = query.gte('held_on', a.joined_on);
  const sessions = await q(query);
  if (!sessions.length) return [];
  const marks = await q(db.from('attendance_marks').select('training_id, present').eq('athlete_id', athleteId).in('training_id', sessions.map(x => x.id)));
  const present = new Map(marks.map(m => [m.training_id, m.present]));
  return sessions.map(x => ({ date: x.held_on, present: !!present.get(x.id) }));
}

async function getAttendanceSheet({ groupId, date }) {
  const athletes = await listGroupAthletes(groupId);
  const session = await q(db.from('training_sessions').select('id').eq('group_id', groupId).eq('held_on', date).maybeSingle());
  const marks = session ? await q(db.from('attendance_marks').select('athlete_id, present').eq('training_id', session.id)) : [];
  const present = new Map(marks.map(m => [m.athlete_id, m.present]));
  return { saved: !!session, athletes: athletes.map(x => ({ ...x, present: session ? !!present.get(x.athleteId) : true })) };
}

async function saveAttendance({ groupId, date, presentIds }) {
  const [session] = await q(db.from('training_sessions').upsert([{ group_id: groupId, held_on: date }], { onConflict: 'group_id,held_on' }).select('id'));
  const athletes = await listGroupAthletes(groupId);
  const rows = athletes.map(x => ({ training_id: session.id, athlete_id: x.athleteId, present: presentIds.includes(x.athleteId) }));
  if (rows.length) await q(db.from('attendance_marks').upsert(rows, { onConflict: 'training_id,athlete_id' }));
}

// Соревнования
const competition = c => ({ id: c.id, title: c.title, discipline: c.discipline, date: c.event_date, city: c.city || '', note: c.note || '' });

async function listCompetitions() {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await q(db.from('competitions').select('*').gte('event_date', today).order('event_date'));
  return rows.map(competition);
}

async function addCompetition({ title, discipline, date, city, note }) {
  await q(db.from('competitions').insert([{ title, discipline, event_date: date, city, note }]));
}

async function deleteCompetition(id) {
  await q(db.from('competitions').delete().eq('id', id));
}

module.exports = {
  findUserByPhone, findUserById, createUser, createAthlete, setPassword,
  listGroupAthletes, listAttendance, getAttendanceSheet, saveAttendance, listCompetitions, addCompetition, deleteCompetition,
  getAthlete, getSubscription, listSubscriptions, togglePayment,
  listVideos, addVideo, listWeights, addWeight, listGallery,
  listMerch, createMerchOrder, listMerchOrders, createTrial, listTrials, listAlerts, addAlert
};
