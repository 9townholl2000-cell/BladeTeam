// Общие помощники интерфейса: поиск элементов, экранирование, уведомления, просмотр видео
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Любой текст из базы проходит через esc() перед вставкой в HTML
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const rub = n => `${Number(n).toLocaleString('ru-RU')} ₽`;

export const formatDate = iso => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
};

let toastTimer;
export function toast(text) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('is-shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-shown'), 3000);
}

// Плитка с фото или видео. item: { title, photo|thumb, video, duration, caption }
export function tile(item, index) {
  const cover = item.thumb || item.photo;
  const media = cover
    ? `<img src="${esc(cover)}" alt="" loading="lazy">`
    : `<video src="${esc(item.video)}#t=0.5" preload="metadata" muted playsinline></video>`;
  return `<figure class="tile" data-i="${index}" tabindex="0" role="button" aria-label="${esc(item.title)}">
    ${media}
    ${item.duration ? `<span class="tile__dur">${item.duration} сек</span>` : ''}
    ${item.video ? '<span class="tile__play" aria-hidden="true"></span>' : ''}
    <figcaption class="tile__cap"><b>${esc(item.title)}</b>${esc(item.caption || '')}</figcaption>
  </figure>`;
}

// Открывает фото или видео во весь экран
export function openMedia({ title, photo, thumb, video }) {
  const dialog = $('#mediaDialog');
  $('#mediaTitle').textContent = title || '';
  $('#mediaBody').innerHTML = video
    ? `<video src="${esc(video)}" controls autoplay playsinline></video>`
    : `<img src="${esc(photo || thumb)}" alt="${esc(title)}">`;
  dialog.showModal();
}

// Клик и Enter по плиткам внутри контейнера открывают просмотр
export function bindTiles(container, items) {
  const open = el => { const t = el.closest('.tile'); if (t) openMedia(items[+t.dataset.i]); };
  container.onclick = e => open(e.target);
  container.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e.target); } };
}

export function initMediaDialog() {
  const dialog = $('#mediaDialog');
  if (!dialog) return;
  $('#mediaClose').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { $('#mediaBody').innerHTML = ''; });   // останавливаем видео
}
