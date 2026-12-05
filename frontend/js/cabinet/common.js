// Куски разметки, общие для нескольких кабинетов
import { esc, formatDate } from '../ui.js';

export const paidTag = ({ paid, validUntil }) =>
  `<span class="tag ${paid ? 'tag--ok' : 'tag--bad'}">${paid ? 'Оплачен' : 'Не оплачен'}</span>`
  + (validUntil ? ` <span class="muted">до ${formatDate(validUntil)}</span>` : '');

export const rowsOrEmpty = (items, row, empty) =>
  items.length ? `<div class="rows">${items.map(row).join('')}</div>` : `<p class="empty">${esc(empty)}</p>`;

export const hello = (title, subtitle) =>
  `<div class="hello"><div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div></div>`;

// Посещаемость
// att: { total, present, percent, months: [{ label, held, present }] }
function attendanceChart(months) {
  const W = 560, H = 210, pad = { l: 8, r: 8, t: 26, b: 30 };
  const max = Math.max(...months.map(m => m.held), 1);
  const slot = (W - pad.l - pad.r) / months.length, bar = Math.min(54, slot * 0.6);
  const y = v => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const bars = months.map((m, i) => {
    const x = pad.l + slot * i + (slot - bar) / 2;
    return `<rect class="att-held" x="${x}" y="${y(m.held)}" width="${bar}" height="${H - pad.b - y(m.held)}"/>
      <rect class="att-present" x="${x}" y="${y(m.present)}" width="${bar}" height="${H - pad.b - y(m.present)}"/>
      <text class="val" x="${x + bar / 2}" y="${y(m.held) - 8}" text-anchor="middle">${m.held ? `${m.present}/${m.held}` : '—'}</text>
      <text x="${x + bar / 2}" y="${H - 9}" text-anchor="middle">${esc(m.label)}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Посещаемость по месяцам"><line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${H - pad.b}" y2="${H - pad.b}"/>${bars}</svg>`;
}

export function attendancePanel(att, title = 'Дневник посещений') {
  if (!att.total) return `<div class="panel panel--wide"><h2>${esc(title)}</h2><p class="empty">Пока нет отмеченных тренировок. Тренер отмечает посещаемость после занятий.</p></div>`;
  return `<div class="panel panel--wide"><h2>${esc(title)} <small>последние 6 месяцев</small></h2>
    <div class="att">
      <div class="att__sum">
        <div class="kpi">${att.present} <small>из ${att.total}</small></div>
        <p class="muted">тренировок посещено, ${att.percent}%</p>
        <div class="meter" role="img" aria-label="Явка ${att.percent}%"><i style="width:${att.percent}%"></i></div>
        <p class="legend"><span class="legend__dot legend__dot--present"></span>был <span class="legend__dot legend__dot--held"></span>всего проведено</p>
      </div>
      <div class="att__chart">${attendanceChart(att.months)}</div>
    </div></div>`;
}

// Соревнования
const MONTH_NAMES = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function competitionRows(items, { deletable = false } = {}) {
  if (!items.length) return '<p class="empty">Ближайшие соревнования появятся здесь, когда их добавит тренер.</p>';
  return `<div class="comps">${items.map(c => {
    const d = new Date(c.date);
    return `<article class="comp">
      <div class="comp__date"><b>${d.getDate()}</b><span>${MONTH_NAMES[d.getMonth()]}</span></div>
      <div class="comp__body"><h3>${esc(c.title)}</h3>
        <p class="muted">${esc(c.discipline)}${c.city ? ` · ${esc(c.city)}` : ''}${c.note ? ` · ${esc(c.note)}` : ''}</p></div>
      ${deletable ? `<button class="btn btn--line btn--sm" data-del-comp="${c.id}" aria-label="Удалить ${esc(c.title)}">Удалить</button>` : ''}
    </article>`;
  }).join('')}</div>`;
}

export const competitionsPanel = (items, options) =>
  `<div class="panel panel--wide"><h2>Ближайшие соревнования <small>панкратион, ММА, джиу-джитсу, боевое самбо</small></h2>${competitionRows(items, options)}</div>`;
