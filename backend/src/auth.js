// Вход по телефону и PIN, подписанные токены и проверка ролей.
// Токен = base64url(данные).подпись HMAC-SHA256. Сервер ничего не хранит, поэтому вход
// переживает перезапуск контейнера, а подделать роль без SESSION_SECRET нельзя.
const crypto = require('crypto');
const router = require('express').Router();
const config = require('./config');
const store = require('./store');
const { wrap, rateLimit, HttpError } = require('./http');
const { hashPassword, verifyPassword } = require('./password');
const content = require('./content');

const secret = config.sessionSecret || crypto.randomBytes(32).toString('hex');
if (!config.sessionSecret) console.warn('SESSION_SECRET не задан: токены сбросятся при перезапуске');

const sign = data => crypto.createHmac('sha256', secret).update(data).digest('base64url');

function issueToken(user) {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + config.sessionTtlHours * 3600e3 })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function readToken(token) {
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const user = JSON.parse(Buffer.from(payload, 'base64url').toString());
  return user.exp > Date.now() ? user : null;
}

// auth() — любой вошедший, auth('coach') — только тренер
const auth = (...roles) => (req, res, next) => {
  const user = readToken((req.headers.authorization || '').replace(/^Bearer /, ''));
  if (!user) return res.status(401).json({ error: 'Войдите заново' });
  if (roles.length && !roles.includes(user.role)) return res.status(403).json({ error: 'Нет доступа к этому разделу' });
  req.user = user;
  next();
};

const normalizePhone = p => {
  const digits = String(p || '').replace(/\D/g, '');
  return digits.length === 11 && digits[0] === '8' ? '+7' + digits.slice(1) : '+' + digits;
};

// Пароль пользователя: свой (scrypt) или, пока он не задан, общий DEMO_PIN
function checkPassword(user, password) {
  const given = String(password || '');
  if (user.passwordHash) return verifyPassword(given, user.passwordHash);
  const pin = config.demoPin;
  return !!pin && given.length === pin.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(pin));
}

const publicUser = u => ({ id: u.id, name: u.name, role: u.role, athleteId: u.athleteId });
const reply = (res, u, status = 200) => res.status(status).json({ token: issueToken(publicUser(u)), user: publicUser(u) });

router.post('/login', rateLimit({ windowMs: 60e3, max: 10 }), wrap(async (req, res) => {
  const u = await store.findUserByPhone(normalizePhone(req.body.phone));
  if (!u || !checkPassword(u, req.body.password ?? req.body.pin)) throw new HttpError(401, 'Неверный телефон или пароль');
  reply(res, u);
}));

// Регистрация спортсмена или родителя. Тренер заводится заранее в базе и здесь создан быть не может.
router.post('/register', rateLimit({ windowMs: 60e3, max: 5 }), wrap(async (req, res) => {
  const b = req.body;
  const clean = (v, max = 60) => String(v || '').trim().replace(/\s+/g, ' ').slice(0, max);
  const role = b.role;
  if (!['athlete', 'parent'].includes(role)) throw new HttpError(400, 'Выберите, кто вы: спортсмен или родитель');
  const firstName = clean(b.firstName), lastName = clean(b.lastName);
  if (firstName.length < 2) throw new HttpError(400, 'Укажите имя');
  const phone = normalizePhone(b.phone);
  if (!/^\+\d{11,15}$/.test(phone)) throw new HttpError(400, 'Телефон в формате +7 900 000-00-00');
  if (String(b.password || '').length < 6) throw new HttpError(400, 'Пароль должен быть не короче 6 символов');
  const groupId = Number(role === 'athlete' ? b.groupId : b.childGroupId);
  if (!content.groups.some(g => g.id === groupId)) throw new HttpError(400, 'Выберите группу');
  if (await store.findUserByPhone(phone)) throw new HttpError(409, 'Этот номер уже зарегистрирован, войдите в кабинет');

  const passwordHash = hashPassword(String(b.password));
  const userId = await store.createUser({ firstName, lastName, phone, role, passwordHash });
  if (role === 'athlete') {
    await store.createAthlete({ userId, groupId });
  } else {
    const childFirst = clean(b.childFirstName);
    if (childFirst.length < 2) throw new HttpError(400, 'Укажите имя ребёнка');
    // У ребёнка нет своего входа: служебный номер нужен только из-за обязательного поля телефона в базе
    const childUserId = await store.createUser({ firstName: childFirst, lastName: clean(b.childLastName) || lastName, phone: `child-${phone.slice(1)}-${Date.now() % 100000}`, role: 'athlete' });
    await store.createAthlete({ userId: childUserId, parentId: userId, groupId });
  }
  reply(res, await store.findUserById(userId), 201);
}));

router.post('/password', auth(), rateLimit({ windowMs: 60e3, max: 10 }), wrap(async (req, res) => {
  const u = await store.findUserById(req.user.id);
  if (!u || !checkPassword(u, req.body.current)) throw new HttpError(403, 'Текущий пароль неверный');
  if (String(req.body.next || '').length < 6) throw new HttpError(400, 'Новый пароль должен быть не короче 6 символов');
  await store.setPassword(u.id, hashPassword(String(req.body.next)));
  res.json({ success: true });
}));

router.get('/me', auth(), (req, res) => {
  const { exp, ...user } = req.user;
  res.json({ user });
});

module.exports = { router, auth, normalizePhone };
