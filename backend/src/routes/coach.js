// Кабинет тренера: оплаты, заявки на пробное, сообщения родителей, заказы мерча, загрузка разборов
const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const store = require('../store');
const config = require('../config');
const { auth } = require('../auth');
const { wrap, HttpError } = require('../http');
const content = require('../content');
const DISCIPLINES = require('../disciplines');

const router = express.Router();
const TAGS = ['Борьба', 'Ударка', 'Партер', 'Ошибки'];

router.use(auth('coach'));

router.get('/state', wrap(async (req, res) => {
  const [subs, trials, alerts, orders, videos, competitions] = await Promise.all([
    store.listSubscriptions(), store.listTrials(), store.listAlerts(), store.listMerchOrders(), store.listVideos(), store.listCompetitions()
  ]);
  res.json({ subs, trials, alerts, orders, videos, competitions, tags: TAGS, groups: content.groups.map(({ id, name }) => ({ id, name })), disciplines: DISCIPLINES });
}));

router.post('/payment', wrap(async (req, res) => {
  const result = await store.togglePayment(Number(req.body.athleteId));
  if (!result) throw new HttpError(404, 'Абонемент не найден');
  res.json(result);
}));

// Видеоразбор: mp4 в теле запроса, название, тег и длительность в заголовках
router.post('/video', express.raw({ type: 'video/mp4', limit: `${config.maxVideoMb}mb` }), wrap(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length < 8) throw new HttpError(400, 'Выберите видеофайл mp4');
  if (req.body.subarray(4, 8).toString() !== 'ftyp') throw new HttpError(400, 'Файл не похож на mp4');
  const header = key => decodeURIComponent(req.get(key) || '');
  const tag = TAGS.includes(header('x-tag')) ? header('x-tag') : TAGS[0];
  const title = header('x-title').trim().slice(0, 150) || 'Новый разбор';
  const duration = Math.round(Number(header('x-duration')));
  if (!(duration >= 1 && duration <= 15)) throw new HttpError(400, 'Разбор должен длиться от 1 до 15 секунд');
  const name = `${crypto.randomUUID()}.mp4`;
  await fs.writeFile(path.join(config.uploadsDir, name), req.body);
  await store.addVideo({ coachId: req.user.id, tag, title, duration, url: `/api/uploads/${name}` });
  res.status(201).json({ success: true });
}));

// Посещаемость
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !Number.isNaN(new Date(v).getTime());
const groupOf = v => {
  const id = Number(v);
  if (!content.groups.some(g => g.id === id)) throw new HttpError(400, 'Выберите группу');
  return id;
};

router.get('/attendance', wrap(async (req, res) => {
  if (!isDate(req.query.date)) throw new HttpError(400, 'Укажите дату');
  res.json(await store.getAttendanceSheet({ groupId: groupOf(req.query.group), date: req.query.date }));
}));

router.post('/attendance', wrap(async (req, res) => {
  if (!isDate(req.body.date)) throw new HttpError(400, 'Укажите дату');
  const presentIds = (Array.isArray(req.body.present) ? req.body.present : []).map(Number);
  await store.saveAttendance({ groupId: groupOf(req.body.groupId), date: req.body.date, presentIds });
  res.status(201).json({ success: true });
}));

// Соревнования
router.post('/competitions', wrap(async (req, res) => {
  const b = req.body;
  const title = String(b.title || '').trim().slice(0, 150);
  if (title.length < 3) throw new HttpError(400, 'Укажите название турнира');
  if (!DISCIPLINES.includes(b.discipline)) throw new HttpError(400, 'Выберите вид борьбы');
  if (!isDate(b.date)) throw new HttpError(400, 'Укажите дату');
  await store.addCompetition({ title, discipline: b.discipline, date: b.date, city: String(b.city || '').trim().slice(0, 80), note: String(b.note || '').trim().slice(0, 300) });
  res.status(201).json({ success: true });
}));

router.delete('/competitions/:id', wrap(async (req, res) => {
  await store.deleteCompetition(Number(req.params.id));
  res.json({ success: true });
}));

module.exports = router;
