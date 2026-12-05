// Мелкие помощники для маршрутов
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Оборачивает async-обработчик, чтобы ошибки попадали в общий обработчик Express
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Простое ограничение частоты запросов по IP (для формы записи и входа)
function rateLimit({ windowMs, max }) {
  if (process.env.NODE_ENV === 'test') return (req, res, next) => next();
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const rec = hits.get(req.ip) || { count: 0, reset: now + windowMs };
    if (now > rec.reset) { rec.count = 0; rec.reset = now + windowMs; }
    rec.count += 1;
    hits.set(req.ip, rec);
    if (rec.count > max) return res.status(429).json({ error: 'Слишком много запросов, попробуйте через минуту' });
    next();
  };
}

module.exports = { HttpError, wrap, rateLimit };
