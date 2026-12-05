// Сводка посещаемости для диаграммы: всего, был, процент и 6 последних месяцев
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

// sessions: [{ date: 'YYYY-MM-DD', present: boolean }]
function summarize(sessions, today = new Date()) {
  const total = sessions.length;
  const present = sessions.filter(s => s.present).length;
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const inMonth = sessions.filter(s => String(s.date).startsWith(key));
    months.push({ key, label: MONTHS[d.getMonth()], held: inMonth.length, present: inMonth.filter(s => s.present).length });
  }
  return { total, present, percent: total ? Math.round((present / total) * 100) : 0, months };
}

module.exports = { summarize };
