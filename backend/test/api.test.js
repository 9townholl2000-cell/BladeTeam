// Проверка API на демо-данных: `npm test` (Supabase не нужен)
const { test, before, after } = require('node:test');
const assert = require('node:assert');

delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.SUPABASE_KEY;
process.env.NODE_ENV = 'test';
process.env.DEMO_PIN = '1234';
process.env.SESSION_SECRET = 'test-secret';
process.env.UPLOADS_DIR = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'bt-'));

const app = require('../src/app');
let server, base;

before(() => new Promise(resolve => {
  server = app.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
after(() => server.close());

const call = async (path, { body, token, method } = {}) => {
  const res = await fetch(base + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, data: await res.json() };
};
const login = async phone => (await call('/api/login', { body: { phone, pin: '1234' } })).data.token;

test('health отвечает ok', async () => {
  const { status, data } = await call('/api/health');
  assert.equal(status, 200);
  assert.equal(data.status, 'ok');
});

test('публичная информация и мерч доступны без входа', async () => {
  assert.equal((await call('/api/info')).data.tariffs.length, 4);
  assert.ok((await call('/api/merch')).data.items.length > 0);
});

test('заявка на пробное проверяет телефон', async () => {
  assert.equal((await call('/api/trial', { body: { name: 'Иван', phone: '123', groupId: 1 } })).status, 400);
  assert.equal((await call('/api/trial', { body: { name: 'Иван', phone: '8 913 000-00-00', groupId: 1 } })).status, 201);
});

test('неверный PIN не пускает', async () => {
  assert.equal((await call('/api/login', { body: { phone: '+79001112233', pin: '0000' } })).status, 401);
});

test('роль проверяется: родитель не видит панель тренера', async () => {
  const token = await login('+79003334455');
  assert.equal((await call('/api/coach/state', { token })).status, 403);
  assert.equal((await call('/api/parent/state', { token })).status, 200);
});

test('поддельный токен отклоняется', async () => {
  const token = await login('+79003334455');
  const [payload, sig] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, 'base64url')), role: 'coach' })).toString('base64url');
  assert.equal((await call('/api/coach/state', { token: `${forged}.${sig}` })).status, 401);
});

test('спортсмен записывает вес', async () => {
  const token = await login('+79002223344');
  assert.equal((await call('/api/athlete/weight', { token, body: { weight: 500 } })).status, 400);
  const before = (await call('/api/athlete/state', { token })).data.weights.length;
  assert.equal((await call('/api/athlete/weight', { token, body: { weight: 76.5 } })).status, 201);
  assert.equal((await call('/api/athlete/state', { token })).data.weights.length, before + 1);
});

test('тренер меняет статус оплаты', async () => {
  const token = await login('+79001112233');
  const { data } = await call('/api/coach/payment', { token, body: { athleteId: 3 } });
  assert.equal(data.paid, true);
});

test('неизвестный адрес API отдаёт 404 в JSON', async () => {
  assert.equal((await call('/api/unknown')).status, 404);
});

test('регистрация спортсмена и вход по своему паролю', async () => {
  const body = { role: 'athlete', firstName: 'Иван', lastName: 'Петров', phone: '8 913 555-11-22', password: 'secret1', groupId: 1 };
  assert.equal((await call('/api/register', { body: { ...body, password: '123' } })).status, 400);
  const created = await call('/api/register', { body });
  assert.equal(created.status, 201);
  assert.equal(created.data.user.role, 'athlete');
  assert.equal((await call('/api/register', { body })).status, 409);
  assert.equal((await call('/api/login', { body: { phone: '+79135551122', password: 'wrong' } })).status, 401);
  assert.equal((await call('/api/login', { body: { phone: '+79135551122', password: 'secret1' } })).status, 200);
  // новый спортсмен без посещений: диаграмма пустая
  const state = await call('/api/athlete/state', { token: created.data.token });
  assert.equal(state.data.attendance.total, 0);
});

test('регистрация родителя создаёт ребёнка, роль coach зарегистрировать нельзя', async () => {
  const parent = { role: 'parent', firstName: 'Ольга', lastName: 'Миронова', phone: '+79136660000', password: 'secret1', childFirstName: 'Саша', childGroupId: 2 };
  const created = await call('/api/register', { body: parent });
  assert.equal(created.status, 201);
  const state = await call('/api/parent/state', { token: created.data.token });
  assert.equal(state.data.child.name, 'Саша Миронова');
  assert.equal(state.data.child.groupId, 2);
  assert.equal((await call('/api/register', { body: { ...parent, role: 'coach', phone: '+79137770000' } })).status, 400);
});

test('тренер отмечает посещаемость, спортсмен видит её в диаграмме', async () => {
  const coach = await login('+79001112233');
  const sheet = await call('/api/coach/attendance?group=1&date=2026-01-15', { token: coach });
  assert.equal(sheet.status, 200);
  assert.ok(sheet.data.athletes.length > 0);
  const athlete = await login('+79002223344');
  const before = (await call('/api/athlete/state', { token: athlete })).data.attendance;
  assert.equal((await call('/api/coach/attendance', { token: coach, body: { groupId: 1, date: '2026-01-15', present: [] } })).status, 201);
  const after = (await call('/api/athlete/state', { token: athlete })).data.attendance;
  assert.equal(after.total, before.total + 1);
  assert.equal(after.present, before.present);
  assert.equal(after.months.length, 6);
});

test('соревнования: тренер добавляет и удаляет, все видят', async () => {
  const coach = await login('+79001112233');
  const parent = await login('+79003334455');
  const date = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10);
  assert.equal((await call('/api/coach/competitions', { token: parent, body: { title: 'Турнир', discipline: 'ММА', date } })).status, 403);
  assert.equal((await call('/api/coach/competitions', { token: coach, body: { title: 'Турнир', discipline: 'Бокс', date } })).status, 400);
  assert.equal((await call('/api/coach/competitions', { token: coach, body: { title: 'Тестовый турнир', discipline: 'Джиу-джитсу', date } })).status, 201);
  const { data } = await call('/api/competitions');
  const added = data.items.find(c => c.title === 'Тестовый турнир');
  assert.ok(added);
  assert.ok((await call('/api/parent/state', { token: parent })).data.competitions.some(c => c.id === added.id));
  assert.equal((await call(`/api/coach/competitions/${added.id}`, { token: coach, method: 'DELETE' })).status, 200);
  assert.ok(!(await call('/api/competitions')).data.items.some(c => c.id === added.id));
});

test('смена пароля требует текущий пароль', async () => {
  const token = await login('+79002223344');
  assert.equal((await call('/api/password', { token, body: { current: 'bad', next: 'newpass1' } })).status, 403);
  assert.equal((await call('/api/password', { token, body: { current: '1234', next: 'newpass1' } })).status, 200);
  assert.equal((await call('/api/login', { body: { phone: '+79002223344', password: '1234' } })).status, 401);
  assert.equal((await call('/api/login', { body: { phone: '+79002223344', password: 'newpass1' } })).status, 200);
});
