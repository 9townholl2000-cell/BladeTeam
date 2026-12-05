// Кабинет спортсмена: абонемент, дневник веса с графиком, видеоразборы
import { $, esc, toast, tile, bindTiles } from '../ui.js';
import { api } from '../api.js';
import { paidTag, hello, attendancePanel, competitionsPanel } from './common.js';

// Линейный график веса на SVG без библиотек
function weightChart(points) {
  if (points.length < 2) return '<p class="empty">Добавьте хотя бы две записи, чтобы увидеть график</p>';
  const W = 640, H = 220, pad = { l: 40, r: 20, t: 24, b: 30 };
  const values = points.map(p => p.weight);
  const min = Math.floor(Math.min(...values) - 1), max = Math.ceil(Math.max(...values) + 1);
  const x = i => pad.l + (i * (W - pad.l - pad.r)) / (points.length - 1);
  const y = v => pad.t + ((max - v) * (H - pad.t - pad.b)) / (max - min);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.weight).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`;
  const grid = [min, (min + max) / 2, max].map(v =>
    `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text x="4" y="${y(v) + 4}">${v.toFixed(0)}</text>`).join('');
  const dots = points.map((p, i) =>
    `<circle class="dot" cx="${x(i)}" cy="${y(p.weight)}" r="5"/><text class="val" x="${x(i)}" y="${y(p.weight) - 12}" text-anchor="middle">${p.weight}</text>
     <text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(p.date)}</text>`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="График веса">${grid}<path class="area" d="${area}"/><path class="line" d="${line}"/>${dots}</svg>`;
}

export function renderAthlete(el, s, { user, reload }) {
  const last = s.weights.at(-1), first = s.weights[0];
  const diff = last && first ? (last.weight - first.weight).toFixed(1) : null;
  el.innerHTML = `
    ${hello(`Привет, ${user.name.split(' ')[0]}`, s.athlete?.group || '')}
    <div class="kpi-row">
      <div class="kpi-card ${s.subscription.paid ? '' : 'kpi-card--bad'}"><div>${paidTag(s.subscription)}</div><p>Абонемент</p></div>
      <div class="kpi-card kpi-card--accent"><div class="kpi">${last ? last.weight : '—'} <small>кг</small></div><p>Текущий вес</p></div>
      <div class="kpi-card"><div class="kpi">${diff === null ? '—' : (diff > 0 ? '+' : '') + diff} <small>кг</small></div><p>С первой записи</p></div>
      <div class="kpi-card"><div class="kpi">${s.attendance.percent}<small>%</small></div><p>Посещаемость</p></div>
    </div>
    <div class="panels">
      <div class="panel panel--two-thirds"><h2>Дневник веса <small>${s.weights.length} записей</small></h2>${weightChart(s.weights)}</div>
      <form class="panel panel--third" id="weightForm">
        <h2>Записать вес</h2>
        <div class="inline-form">
          <input class="input" name="weight" type="number" step="0.1" min="20" max="300" inputmode="decimal" placeholder="Вес, кг" required>
          <button class="btn">Сохранить</button>
        </div>
        <p class="hint">Взвешивайтесь утром натощак, чтобы видеть реальную динамику перед турниром.</p>
        ${s.subscription.paid ? '' : '<p class="hint" style="color:var(--bad)">Абонемент не оплачен: запись на спарринги закрыта, пока тренер не отметит оплату.</p>'}
      </form>
      ${attendancePanel(s.attendance)}
      ${competitionsPanel(s.competitions)}
      <div class="panel panel--wide"><h2>Разборы приёмов <small>до 15 секунд</small></h2><div class="tiles" id="videoTiles"></div></div>
    </div>`;

  const items = s.videos.map(v => ({ ...v, caption: v.tag }));
  $('#videoTiles').innerHTML = items.map(tile).join('') || '<p class="empty">Разборов пока нет</p>';
  bindTiles($('#videoTiles'), items);

  $('#weightForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await api.post('/api/athlete/weight', { weight: e.target.weight.value });
      toast('Вес сохранён');
      reload();
    } catch (err) { toast(err.message); }
  };
}
