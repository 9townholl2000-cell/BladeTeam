// Точка входа: `node src/server.js`
const config = require('./config');
const app = require('./app');

app.listen(config.port, () => {
  console.log(`Blade Team API: http://localhost:${config.port} (данные: ${config.storeMode})`);
  if (config.storeMode === 'memory') {
    console.warn('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY не заданы: включены демо-данные в памяти');
  }
});
