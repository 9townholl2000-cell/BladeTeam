// Демо-хранилище в памяти: те же функции, что и в supabase.js, но без базы.
// Нужно, чтобы сайт можно было открыть и показать без интернета и ключей.
// Данные сбрасываются при перезапуске сервера.
const seed = require('./seed');

const data = JSON.parse(JSON.stringify(seed));
const nextId = list => Math.max(0, ...list.map(x => x.id)) + 1;
const userName = id => data.users.find(u => u.id === id)?.name || '';
const groupName = id => data.groups.find(g => g.id === id)?.name || '';

function buildUser(u) {
  if (!u) return null;
  const a = u.role === 'athlete' ? data.athletes.find(x => x.userId === u.id)
    : u.role === 'parent' ? data.athletes.find(x => x.parentId === u.id) : null;
  return { id: u.id, name: u.name, role: u.role, athleteId: a?.id ?? null, passwordHash: u.passwordHash || null };
}

async function findUserByPhone(phone) { return buildUser(data.users.find(x => x.phone === phone)); }
async function findUserById(id) { return buildUser(data.users.find(x => x.id === id)); }

async function createUser({ firstName, lastName, phone, role, passwordHash }) {
  const id = nextId(data.users);
  data.users.push({ id, name: `${firstName} ${lastName}`.trim(), phone, role, passwordHash: passwordHash || null });
  return id;
}

async function createAthlete({ userId, parentId = null, groupId }) {
  const id = nextId(data.athletes);
  data.athletes.push({ id, userId, parentId, groupId, joinedOn: new Date().toISOString().slice(0, 10) });
  return id;
}

async function setPassword(userId, passwordHash) { data.users.find(u => u.id === userId).passwordHash = passwordHash; }

async function getAthlete(id) {
  const a = data.athletes.find(x => x.id === id);
  return a && { id: a.id, groupId: a.groupId, name: userName(a.userId), group: groupName(a.groupId) };
}

async function getSubscription(athleteId) {
  const s = data.subscriptions.find(x => x.athleteId === athleteId);
  return { paid: !!s?.paid, validUntil: s?.validUntil || null };
}

async function listSubscriptions() {
  return data.athletes.map(a => {
    const s = data.subscriptions.find(x => x.athleteId === a.id);
    return { athleteId: a.id, name: userName(a.userId), groupId: a.groupId, paid: !!s?.paid, validUntil: s?.validUntil || null };
  });
}

async function togglePayment(athleteId) {
  if (!data.athletes.some(a => a.id === athleteId)) return null;
  let s = data.subscriptions.find(x => x.athleteId === athleteId);
  if (!s) { s = { athleteId, paid: false, validUntil: null }; data.subscriptions.push(s); }
  s.paid = !s.paid;
  return { paid: s.paid };
}

async function listVideos() { return [...data.videos].sort((a, b) => b.id - a.id); }

async function addVideo({ tag, title, duration, url }) {
  data.videos.push({ id: nextId(data.videos), title, duration, thumb: null, video: url, tag });
}

async function listWeights(athleteId) {
  return data.weights.filter(w => w.athleteId === athleteId).map(({ date, weight }) => ({ date, weight }));
}

async function addWeight(athleteId, weight, date) {
  data.weights.push({ id: nextId(data.weights), athleteId, weight, date });
}

async function listGallery({ groupId } = {}) {
  return data.gallery.filter(g => !groupId || g.groupId === groupId).map(g => ({ ...g, group: groupName(g.groupId) }));
}

async function listMerch() { return data.merch; }

async function createMerchOrder(userId, productId, size) {
  data.orders.unshift({ id: nextId(data.orders), userId, productId, size, qty: 1 });
}

async function listMerchOrders() {
  return data.orders.map(o => ({ who: userName(o.userId), item: data.merch.find(m => m.id === o.productId)?.name || '', size: o.size, qty: o.qty }));
}

async function createTrial({ name, phone, groupId }) {
  data.trials.unshift({ id: nextId(data.trials), name, phone, groupId });
}

async function listTrials() {
  return data.trials.map(t => ({ name: t.name, phone: t.phone, group: groupName(t.groupId) }));
}

async function listAlerts({ parentId } = {}) {
  return data.alerts.filter(a => !parentId || a.parentId === parentId).map(a => ({ status: a.text, time: a.time, from: userName(a.parentId) }));
}

async function addAlert({ parentId, athleteId, text, time }) {
  data.alerts.unshift({ id: nextId(data.alerts), parentId, athleteId, text, time });
}

// Посещаемость
async function listGroupAthletes(groupId) {
  return data.athletes.filter(a => a.groupId === groupId).map(a => ({ athleteId: a.id, name: userName(a.userId) }));
}

async function listAttendance(athleteId) {
  const a = data.athletes.find(x => x.id === athleteId);
  if (!a) return [];
  return data.sessions
    .filter(x => x.groupId === a.groupId && (!a.joinedOn || x.date >= a.joinedOn))
    .sort((x, y) => x.date.localeCompare(y.date))
    .map(x => ({ date: x.date, present: !!data.marks.find(m => m.sessionId === x.id && m.athleteId === athleteId)?.present }));
}

async function getAttendanceSheet({ groupId, date }) {
  const session = data.sessions.find(x => x.groupId === groupId && x.date === date);
  const athletes = await listGroupAthletes(groupId);
  return { saved: !!session, athletes: athletes.map(a => ({ ...a, present: session ? !!data.marks.find(m => m.sessionId === session.id && m.athleteId === a.athleteId)?.present : true })) };
}

async function saveAttendance({ groupId, date, presentIds }) {
  let session = data.sessions.find(x => x.groupId === groupId && x.date === date);
  if (!session) { session = { id: nextId(data.sessions), groupId, date }; data.sessions.push(session); }
  data.marks = data.marks.filter(m => m.sessionId !== session.id);
  for (const a of await listGroupAthletes(groupId)) data.marks.push({ sessionId: session.id, athleteId: a.athleteId, present: presentIds.includes(a.athleteId) });
}

// Соревнования
async function listCompetitions() {
  const today = new Date().toISOString().slice(0, 10);
  return data.competitions.filter(c => c.date >= today).sort((a, b) => a.date.localeCompare(b.date));
}

async function addCompetition({ title, discipline, date, city, note }) {
  data.competitions.push({ id: nextId(data.competitions), title, discipline, date, city: city || '', note: note || '' });
}

async function deleteCompetition(id) { data.competitions = data.competitions.filter(c => c.id !== id); }

module.exports = {
  findUserByPhone, findUserById, createUser, createAthlete, setPassword,
  listGroupAthletes, listAttendance, getAttendanceSheet, saveAttendance, listCompetitions, addCompetition, deleteCompetition,
  getAthlete, getSubscription, listSubscriptions, togglePayment,
  listVideos, addVideo, listWeights, addWeight, listGallery,
  listMerch, createMerchOrder, listMerchOrders, createTrial, listTrials, listAlerts, addAlert
};
