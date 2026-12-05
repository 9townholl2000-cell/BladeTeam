// Выбор хранилища: Supabase (если заданы ключи) или демо-данные в памяти.
// Обе реализации отдают одинаковые функции, поэтому маршруты не знают, откуда данные.
const config = require('../config');

module.exports = config.storeMode === 'supabase' ? require('./supabase') : require('./memory');
