// Публичные данные (без входа): информация о клубе, мерч, галерея, разборы, запись на пробное
const router = require('express').Router();
const store = require('../store');
const content = require('../content');
const { wrap, rateLimit, HttpError } = require('../http');
const { normalizePhone } = require('../auth');

router.get('/info', (req, res) => res.json(content));

router.get('/competitions', wrap(async (req, res) => res.json({ items: await store.listCompetitions() })));

router.get('/merch', wrap(async (req, res) => res.json({ items: await store.listMerch() })));

router.get('/gallery', wrap(async (req, res) => {
  const groupId = Number(req.query.group) || undefined;
  res.json({ items: await store.listGallery({ groupId }) });
}));

router.get('/videos', wrap(async (req, res) => res.json({ items: await store.listVideos() })));

router.post('/trial', rateLimit({ windowMs: 60e3, max: 5 }), wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 100);
  const phone = normalizePhone(req.body.phone);
  const groupId = Number(req.body.groupId);
  if (name.length < 2) throw new HttpError(400, 'Укажите имя');
  if (!/^\+\d{11,15}$/.test(phone)) throw new HttpError(400, 'Телефон в формате +7 900 000-00-00');
  if (!content.groups.some(g => g.id === groupId)) throw new HttpError(400, 'Выберите группу');
  await store.createTrial({ name, phone, groupId });
  res.status(201).json({ success: true });
}));

module.exports = router;
