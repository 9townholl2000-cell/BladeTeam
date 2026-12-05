// Настройка Express: общие middleware, маршруты /api и обработка ошибок
const express = require('express');
const path = require('path');
const fs = require('fs');
const config = require('./config');

fs.mkdirSync(config.uploadsDir, { recursive: true });

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // за nginx: настоящий IP клиента в X-Forwarded-For

app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  next();
});
app.use('/api', express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok', store: config.storeMode, time: new Date().toISOString() }));
app.use('/api/uploads', express.static(config.uploadsDir, { maxAge: '7d', fallthrough: false }));

app.use('/api', require('./routes/public'));
app.use('/api', require('./auth').router);
app.use('/api/athlete', require('./routes/athlete'));
app.use('/api/parent', require('./routes/parent'));
app.use('/api/coach', require('./routes/coach'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Нет такого адреса API' }));

if (config.serveFrontend) {
  app.use(express.static(path.join(__dirname, '..', '..', 'frontend')));
}

// Одна точка обработки ошибок: в ответ уходит понятный текст, подробности только в лог сервера
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Ошибка сервера, попробуйте позже' : err.message });
});

module.exports = app;
