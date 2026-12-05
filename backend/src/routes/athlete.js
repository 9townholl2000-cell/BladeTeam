// Кабинет спортсмена: абонемент, дневник веса, видеоразборы
const router = require('express').Router();
const store = require('../store');
const { auth } = require('../auth');
const { wrap, HttpError } = require('../http');
const { summarize } = require('../attendance');

router.use(auth('athlete'));

router.get('/state', wrap(async (req, res) => {
  const id = req.user.athleteId;
  const [athlete, sub, weights, videos, attendance, competitions] = await Promise.all([
    store.getAthlete(id), store.getSubscription(id), store.listWeights(id), store.listVideos(),
    store.listAttendance(id), store.listCompetitions()
  ]);
  res.json({ athlete, subscription: sub, weights, videos, attendance: summarize(attendance), competitions });
}));

router.post('/weight', wrap(async (req, res) => {
  const weight = Math.round(parseFloat(req.body.weight) * 10) / 10;
  if (!(weight >= 20 && weight <= 300)) throw new HttpError(400, 'Вес должен быть от 20 до 300 кг');
  const date = new Date().toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Novosibirsk' });
  await store.addWeight(req.user.athleteId, weight, date);
  res.status(201).json({ success: true });
}));

module.exports = router;
