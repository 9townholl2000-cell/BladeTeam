// Кабинет родителя: абонемент ребёнка, быстрые статусы тренеру, галерея группы, заказ мерча
const router = require('express').Router();
const store = require('../store');
const { auth } = require('../auth');
const { wrap, HttpError } = require('../http');
const { summarize } = require('../attendance');

const STATUSES = ['Опоздаем на 15 минут', 'Заболел, не придёт', 'Заберу после тренировки', 'Пропустим тренировку'];
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

router.use(auth('parent'));

router.get('/state', wrap(async (req, res) => {
  const u = req.user;
  const child = await store.getAthlete(u.athleteId);
  const [sub, alerts, gallery, merch, attendance, competitions] = await Promise.all([
    store.getSubscription(u.athleteId), store.listAlerts({ parentId: u.id }),
    store.listGallery({ groupId: child?.groupId }), store.listMerch(),
    store.listAttendance(u.athleteId), store.listCompetitions()
  ]);
  res.json({ child, subscription: sub, alerts, gallery, merch, attendance: summarize(attendance), competitions, statuses: STATUSES, sizes: SIZES });
}));

router.post('/status', wrap(async (req, res) => {
  const text = String(req.body.status || '');
  if (!STATUSES.includes(text)) throw new HttpError(400, 'Неизвестный статус');
  const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Novosibirsk' });
  await store.addAlert({ parentId: req.user.id, athleteId: req.user.athleteId, text, time });
  res.status(201).json({ success: true });
}));

router.post('/order', wrap(async (req, res) => {
  const productId = Number(req.body.productId);
  const size = String(req.body.size || '');
  if (!SIZES.includes(size)) throw new HttpError(400, 'Выберите размер');
  if (!(await store.listMerch()).some(m => m.id === productId)) throw new HttpError(400, 'Нет такого товара');
  await store.createMerchOrder(req.user.id, productId, size);
  res.status(201).json({ success: true });
}));

module.exports = router;
