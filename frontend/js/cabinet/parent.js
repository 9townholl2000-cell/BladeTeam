// Кабинет родителя: абонемент ребёнка, кнопки-статусы тренеру, галерея группы, заказ мерча
import { $, $$, esc, rub, toast, tile, bindTiles, formatDate } from '../ui.js';
import { api } from '../api.js';
import { paidTag, rowsOrEmpty, hello, attendancePanel, competitionsPanel } from './common.js';

export function renderParent(el, s, { reload }) {
  const child = s.child || {};
  el.innerHTML = `
    ${hello(child.name || 'Ваш ребёнок', child.group || '')}
    <div class="panels">
      <div class="panel panel--third"><h2>Абонемент</h2>
        <p>${paidTag(s.subscription)}</p>
        <p class="hint">Оплата раз в месяц. При долге запись на тренировки блокируется автоматически.</p>
      </div>
      <div class="panel panel--two-thirds"><h2>Сообщить тренеру <small>одним нажатием</small></h2>
        <div class="statuses" id="statuses">${s.statuses.map(t => `<button class="btn" data-status="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      </div>
      ${attendancePanel(s.attendance, 'Посещаемость ребёнка')}
      ${competitionsPanel(s.competitions)}
      <div class="panel panel--wide"><h2>Фото и видео группы <small>${esc(child.group || '')}</small></h2><div class="tiles" id="galleryTiles"></div></div>
      <div class="panel"><h2>Мерч клуба</h2><div class="shop" id="shop"></div></div>
      <div class="panel"><h2>Мои сообщения тренеру</h2>
        ${rowsOrEmpty(s.alerts, a => `<div><span>${esc(a.status)}</span><span class="muted">${esc(a.time)}</span></div>`, 'Сообщений пока нет')}
      </div>
    </div>`;

  const items = s.gallery.map(g => ({ ...g, caption: formatDate(g.date) }));
  $('#galleryTiles').innerHTML = items.map(tile).join('') || '<p class="empty">Тренер пока не добавил материалы</p>';
  bindTiles($('#galleryTiles'), items);

  $('#shop').innerHTML = s.merch.map(m => `
    <form class="shop-item" data-id="${m.id}">
      <img src="${esc(m.image)}" alt="">
      <div>
        <h3>${esc(m.name)}</h3>
        <p class="muted">${rub(m.price)}</p>
        <div class="inline-form">
          <select class="input" name="size" aria-label="Размер">${s.sizes.map(z => `<option ${z === 'M' ? 'selected' : ''}>${z}</option>`).join('')}</select>
          <button class="btn btn--sm">Заказать</button>
        </div>
      </div>
    </form>`).join('');

  $$('.shop-item').forEach(form => form.onsubmit = async e => {
    e.preventDefault();
    try {
      await api.post('/api/parent/order', { productId: +form.dataset.id, size: form.size.value });
      toast('Заказ отправлен тренеру. Оплата и выдача в зале');
      reload();
    } catch (err) { toast(err.message); }
  });

  $('#statuses').onclick = async e => {
    const b = e.target.closest('[data-status]');
    if (!b) return;
    try {
      await api.post('/api/parent/status', { status: b.dataset.status });
      toast('Тренер получил сообщение');
      reload();
    } catch (err) { toast(err.message); }
  };
}
