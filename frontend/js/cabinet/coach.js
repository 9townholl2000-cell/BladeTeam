// Кабинет тренера: оплаты, заявки на пробное, сообщения родителей, заказы мерча, загрузка разборов
import { $, $$, esc, toast, tile, bindTiles } from '../ui.js';
import { api } from '../api.js';
import { paidTag, rowsOrEmpty, hello, competitionRows } from './common.js';

// Длительность видео читаем в браузере, до загрузки на сервер
const videoDuration = file => new Promise(resolve => {
  const v = document.createElement('video');
  v.preload = 'metadata';
  v.onloadedmetadata = () => { URL.revokeObjectURL(v.src); resolve(v.duration); };
  v.onerror = () => resolve(0);
  v.src = URL.createObjectURL(file);
});

const today = () => new Date().toISOString().slice(0, 10);

export function renderCoach(el, s, { user, reload }) {
  const debtors = s.subs.filter(x => !x.paid).length;
  el.innerHTML = `
    ${hello(`Здравствуйте, ${user.name.split(' ')[0]}`, 'Панель тренера')}
    <div class="kpi-row">
      <div class="kpi-card"><div class="kpi">${s.subs.length}</div><p>Спортсменов с абонементом</p></div>
      <div class="kpi-card ${debtors ? 'kpi-card--bad' : ''}"><div class="kpi">${debtors}</div><p>Не оплатили</p></div>
      <div class="kpi-card kpi-card--accent"><div class="kpi">${s.trials.length}</div><p>Заявок на пробное</p></div>
      <div class="kpi-card"><div class="kpi">${s.orders.length}</div><p>Заказов мерча</p></div>
    </div>
    <div class="panels">
      <div class="panel"><h2>Оплата абонементов</h2>
        ${rowsOrEmpty(s.subs, x => `<div><span><b>${esc(x.name)}</b></span><span class="rows__end">${paidTag({ paid: x.paid })}<button class="btn btn--line btn--sm" data-pay="${x.athleteId}">${x.paid ? 'Снять' : 'Отметить'}</button></span></div>`, 'Нет абонементов')}
      </div>
      <div class="panel"><h2>Заявки на пробное</h2>
        ${rowsOrEmpty(s.trials, t => `<div><span><b>${esc(t.name)}</b><br><a class="muted" href="tel:${esc(t.phone)}">${esc(t.phone)}</a></span><span class="muted">${esc(t.group)}</span></div>`, 'Новых заявок нет')}
      </div>
      <div class="panel"><h2>Сообщения родителей</h2>
        ${rowsOrEmpty(s.alerts, a => `<div><span><b>${esc(a.from)}</b><br>${esc(a.status)}</span><span class="muted">${esc(a.time)}</span></div>`, 'Сообщений нет')}
      </div>
      <div class="panel"><h2>Заказы мерча</h2>
        ${rowsOrEmpty(s.orders, o => `<div><span><b>${esc(o.who)}</b><br><span class="muted">${esc(o.item)}${o.size ? `, размер ${esc(o.size)}` : ''}</span></span><span class="muted">× ${o.qty}</span></div>`, 'Заказов нет')}
      </div>
      <div class="panel panel--wide" id="attendancePanel">
        <h2>Посещаемость <small>отметьте, кто пришёл на тренировку</small></h2>
        <form class="inline-form" id="sheetForm">
          <select class="input" name="group" aria-label="Группа">${s.groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>
          <input class="input" type="date" name="date" value="${today()}" max="${today()}" required aria-label="Дата тренировки">
          <button class="btn">Показать список</button>
        </form>
        <div id="sheet"></div>
      </div>
      <div class="panel panel--wide" id="compPanel">
        <h2>Соревнования <small>видят все на сайте и в кабинетах</small></h2>
        <form class="inline-form" id="compForm">
          <input class="input" name="title" placeholder="Название турнира" required maxlength="150" style="flex:3 1 220px">
          <select class="input" name="discipline" aria-label="Вид борьбы" style="flex:1 1 150px">${s.disciplines.map(d => `<option>${esc(d)}</option>`).join('')}</select>
          <input class="input" type="date" name="date" min="${today()}" required aria-label="Дата" style="flex:1 1 150px">
          <input class="input" name="city" placeholder="Город" maxlength="80" style="flex:1 1 130px">
          <button class="btn">Добавить</button>
        </form>
        <div id="compList">${competitionRows(s.competitions, { deletable: true })}</div>
      </div>
      <form class="panel panel--wide" id="videoForm">
        <h2>Загрузить разбор <small>mp4, до 15 секунд</small></h2>
        <div class="inline-form">
          <input class="input" name="title" maxlength="150" placeholder="Название приёма" required style="flex:2 1 220px">
          <select class="input" name="tag" style="flex:1 1 120px">${s.tags.map(t => `<option>${esc(t)}</option>`).join('')}</select>
          <input class="input" name="file" type="file" accept="video/mp4" required style="flex:2 1 220px">
          <button class="btn">Загрузить</button>
        </div>
      </form>
      <div class="panel panel--wide"><h2>Разборы клуба <small>${s.videos.length}</small></h2><div class="tiles" id="videoTiles"></div></div>
    </div>`;

  const items = s.videos.map(v => ({ ...v, caption: v.tag }));
  $('#videoTiles').innerHTML = items.map(tile).join('') || '<p class="empty">Разборов пока нет</p>';
  bindTiles($('#videoTiles'), items);

  el.querySelector('.panels').onclick = async e => {
    const b = e.target.closest('[data-pay]');
    if (!b) return;
    try {
      await api.post('/api/coach/payment', { athleteId: +b.dataset.pay });
      reload();
    } catch (err) { toast(err.message); }
  };

  initAttendance(s);
  initCompetitions(reload);

  $('#videoForm').onsubmit = async e => {
    e.preventDefault();
    const form = e.target;
    const file = form.file.files[0];
    if (!file) return toast('Выберите файл');
    const duration = await videoDuration(file);
    if (!duration || duration > 15.5) return toast('Разбор должен быть не длиннее 15 секунд');
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      await api.upload('/api/coach/video', file, {
        'X-Title': encodeURIComponent(form.title.value),
        'X-Tag': encodeURIComponent(form.tag.value),
        'X-Duration': String(Math.max(1, Math.round(duration)))
      });
      toast('Разбор загружен');
      reload();
    } catch (err) {
      toast(err.message);
      button.disabled = false;
    }
  };
}

// Список группы с галочками «был»; сохраняется одной кнопкой
function initAttendance() {
  const form = $('#sheetForm');
  const box = $('#sheet');
  form.onsubmit = async e => {
    e.preventDefault();
    const { group, date } = form;
    try {
      const sheet = await api.get(`/api/coach/attendance?group=${group.value}&date=${date.value}`);
      if (!sheet.athletes.length) { box.innerHTML = '<p class="empty">В этой группе пока нет спортсменов</p>'; return; }
      box.innerHTML = `<div class="rows sheet">${sheet.athletes.map(a => `
        <label><span><b>${esc(a.name)}</b></span><input type="checkbox" class="check" value="${a.athleteId}" ${a.present ? 'checked' : ''}></label>`).join('')}</div>
        <div class="sheet__actions"><button class="btn btn--accent" id="saveSheet">Сохранить отметки</button>
        <span class="muted">${sheet.saved ? 'Тренировка уже отмечена, можно исправить' : 'Новая тренировка'}</span></div>`;
      $('#saveSheet').onclick = async () => {
        const present = $$('.sheet input:checked').map(i => +i.value);
        try {
          await api.post('/api/coach/attendance', { groupId: +group.value, date: date.value, present });
          toast(`Сохранено: пришли ${present.length} из ${sheet.athletes.length}`);
        } catch (err) { toast(err.message); }
      };
    } catch (err) { toast(err.message); }
  };
}

function initCompetitions(reload) {
  $('#compForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await api.post('/api/coach/competitions', Object.fromEntries(new FormData(e.target)));
      toast('Соревнование добавлено');
      reload();
    } catch (err) { toast(err.message); }
  };
  $('#compList').onclick = async e => {
    const b = e.target.closest('[data-del-comp]');
    if (!b) return;
    try {
      await api.del(`/api/coach/competitions/${b.dataset.delComp}`);
      reload();
    } catch (err) { toast(err.message); }
  };
}
