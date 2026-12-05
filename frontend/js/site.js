// Публичный сайт: данные клуба из API, расписание, цены, галерея, мерч, отзывы, форма записи
import { $, $$, esc, rub, formatDate, toast, tile, bindTiles, initMediaDialog, openMedia } from './ui.js';
import { api } from './api.js';

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

// «Пн–Пт» → [0,1,2,3,4]
function dayRange(label) {
  const [from, to] = label.split('–').map(d => DAYS.indexOf(d.trim()));
  if (to === undefined || to < 0) return [from];
  return DAYS.map((_, i) => i).filter(i => i >= from && i <= to);
}

function renderTraining({ groups }) {
  $('#groups').innerHTML = groups.map(g => `
    <article class="group">
      <div class="group__top"><h3>${esc(g.name)}</h3><span class="group__age">${esc(g.age)}</span></div>
      ${g.schedule.map(s => `<p class="group__time">${esc(s.time)}</p><p class="group__days">${esc(s.days)}</p>`).join('')}
    </article>`).join('');

  const head = `<thead><tr><th>Группа</th>${DAYS.map(d => `<th>${d}</th>`).join('')}</tr></thead>`;
  const rows = groups.map(g => {
    const cells = DAYS.map((_, day) => {
      const slot = g.schedule.find(s => dayRange(s.days).includes(day));
      return `<td>${slot ? `<span class="slot ${g.id === 2 ? 'slot--kids' : ''}">${esc(slot.time)}</span>` : '<span class="off">—</span>'}</td>`;
    }).join('');
    return `<tr><td><b>${esc(g.name)}</b></td>${cells}</tr>`;
  }).join('');
  $('#week').innerHTML = head + `<tbody>${rows}</tbody>`;
}

function renderPrices({ tariffs }) {
  $('#tariffs').innerHTML = tariffs.map(t => `
    <article class="price">
      <h3>${esc(t.title)}</h3>
      <ul>${t.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <p class="price__sum">${rub(t.price)}<small>${esc(t.unit)}</small></p>
      <a class="btn btn--sm" href="#trial" data-group="${t.groupId ?? ''}">${t.groupId ? 'Пробное бесплатно' : 'Договориться о времени'}</a>
    </article>`).join('');

  // Кнопка тарифа выбирает группу в форме; для персональных ведёт к контактам
  $('#tariffs').onclick = e => {
    const btn = e.target.closest('[data-group]');
    if (!btn) return;
    if (btn.dataset.group) {
      $('#trialGroup').value = btn.dataset.group;
    } else {
      e.preventDefault();
      $('#contacts').scrollIntoView();
    }
  };
}

function renderReviews({ rating, reviews, club }) {
  $('#rating').innerHTML = `
    <span class="rating__value">${rating.value.toFixed(1).replace('.', ',')}</span>
    <span class="rating__meta"><span class="stars" aria-label="5 из 5">★★★★★</span><br>
      ${rating.votes} оценок в 2ГИС · <a href="${esc(club.gis)}/tab/reviews" target="_blank" rel="noopener">все отзывы</a></span>`;
  $('#reviewList').innerHTML = reviews.map(r => `
    <article class="review">
      <span class="stars" aria-label="5 из 5">★★★★★</span>
      <p>${esc(r.text)}</p>
      <footer><span><b>${esc(r.author)}</b> · ${formatDate(r.date)}</span><a href="${esc(r.url)}" target="_blank" rel="noopener">2ГИС</a></footer>
    </article>`).join('');
}

function renderContacts({ club }) {
  $('#contactList').innerHTML = [
    ['Адрес', `${esc(club.city)}, ${esc(club.address)}`],
    ['Часы работы', esc(club.hours)],
    ['Телефон', `<a href="tel:${esc(club.phoneRaw)}">${esc(club.phone)}</a>`]
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('#contactActions').innerHTML = `
    <a class="btn" href="${esc(club.route)}" target="_blank" rel="noopener">Построить маршрут</a>
    <a class="btn btn--line" href="tel:${esc(club.phoneRaw)}">Позвонить</a>
    <a class="btn btn--line" href="${esc(club.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>
    <a class="btn btn--line" href="${esc(club.telegram)}" target="_blank" rel="noopener">Telegram</a>`;
  $('#mapLink').href = club.gis;
}

// Ближайшие соревнования клуба
async function initCompetitions() {
  const box = $('#competitionList');
  try {
    const { items } = await api.get('/api/competitions');
    box.innerHTML = items.length ? `<div class="comps">${items.map(c => {
      const d = new Date(c.date);
      return `<article class="comp">
        <div class="comp__date"><b>${d.getDate()}</b><span>${d.toLocaleDateString('ru-RU', { month: 'short' }).replace('.', '')}</span></div>
        <div class="comp__body"><h3>${esc(c.title)}</h3>
          <p><span class="comp__tag">${esc(c.discipline)}</span>${c.city ? esc(c.city) : ''}${c.note ? ` · ${esc(c.note)}` : ''}</p></div>
      </article>`;
    }).join('')}</div>` : '<p class="empty">Ближайшие соревнования появятся здесь. Следите за обновлениями.</p>';
  } catch { box.innerHTML = '<p class="empty">Не удалось загрузить соревнования</p>'; }
}

// Галерея: фото и видео групп + разборы приёмов, с фильтром
async function initGallery() {
  const grid = $('#galleryGrid');
  try {
    const [{ items: gallery }, { items: videos }] = await Promise.all([api.get('/api/gallery'), api.get('/api/videos')]);
    const all = [
      ...videos.map(v => ({ ...v, kind: 'videos', caption: `Разбор · ${v.tag}` })),
      ...gallery.map(g => ({ ...g, kind: String(g.groupId), caption: g.group }))
    ];
    const show = filter => {
      const list = filter === 'all' ? all : all.filter(x => x.kind === filter);
      grid.innerHTML = list.length ? list.map(tile).join('') : '<p class="empty">Здесь пока пусто</p>';
      bindTiles(grid, list);
    };
    $('#galleryFilters').onclick = e => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      $$('.chip', e.currentTarget).forEach(c => { c.classList.toggle('is-active', c === chip); c.setAttribute('aria-selected', c === chip); });
      show(chip.dataset.filter);
    };
    show('all');
  } catch {
    grid.innerHTML = '<p class="empty">Галерея временно недоступна</p>';
  }
}

// Мерч: выбор размера и заказ через мессенджер тренера
async function initMerch(club) {
  const grid = $('#merchGrid');
  try {
    const { items } = await api.get('/api/merch');
    grid.innerHTML = items.map(m => `
      <article class="product" data-id="${m.id}">
        <img class="product__img" src="${esc(m.image)}" alt="${esc(m.name)}" loading="lazy">
        <div class="product__body">
          <div class="product__top"><h3>${esc(m.name)}</h3><span class="product__price">${rub(m.price)}</span></div>
          <fieldset class="sizes"><legend>Размер</legend>
            ${SIZES.map((s, i) => `<label><input type="radio" name="size-${m.id}" value="${s}" ${i === 1 ? 'checked' : ''}><span>${s}</span></label>`).join('')}
          </fieldset>
          <div class="product__order">
            <a class="btn btn--sm" data-via="whatsapp" target="_blank" rel="noopener">WhatsApp</a>
            <a class="btn btn--sm btn--line" data-via="telegram" target="_blank" rel="noopener">Telegram</a>
          </div>
        </div>
      </article>`).join('') + `
      <figure class="product product--photo">
        <img src="/assets/img/merch/coach-merch.jpg" alt="Тренер Blade Team в клубной футболке" loading="lazy">
        <p>Клубная футболка на тренировке</p>
      </figure>`;

    // Ссылка на мессенджер с готовым текстом заказа
    const updateLinks = card => {
      const m = items.find(x => x.id === +card.dataset.id);
      const size = $('input:checked', card).value;
      const text = encodeURIComponent(`Здравствуйте! Хочу заказать: ${m.name}, размер ${size}, ${rub(m.price)}.`);
      $('[data-via="whatsapp"]', card).href = `${club.whatsapp}?text=${text}`;
      $('[data-via="telegram"]', card).href = club.telegram;
    };
    $$('.product[data-id]', grid).forEach(updateLinks);
    grid.onchange = e => updateLinks(e.target.closest('.product'));
    grid.onclick = e => {
      if (e.target.matches('.product__img')) openMedia({ title: e.target.alt, photo: e.target.src });
    };
  } catch {
    grid.innerHTML = '<p class="empty">Мерч временно недоступен</p>';
  }
}

function initTrialForm() {
  const form = $('#trialForm');
  const msg = $('#trialMsg');
  form.onsubmit = async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const digits = data.phone.replace(/\D/g, '');
    msg.className = 'form-msg is-bad';
    if (data.name.trim().length < 2) { msg.textContent = 'Укажите имя'; return form.name.focus(); }
    if (digits.length < 11) { msg.textContent = 'Укажите телефон полностью, например +7 900 000-00-00'; return form.phone.focus(); }
    const button = $('button', form);
    button.disabled = true;
    try {
      await api.post('/api/trial', data);
      form.reset();
      msg.className = 'form-msg is-ok';
      msg.textContent = 'Заявка отправлена. Тренер перезвонит в течение дня.';
    } catch (err) {
      msg.textContent = err.message;
    } finally {
      button.disabled = false;
    }
  };
}

function initMenu() {
  const burger = $('#burger');
  const nav = $('#nav');
  const toggle = open => { nav.classList.toggle('is-open', open); burger.setAttribute('aria-expanded', open); };
  burger.onclick = () => toggle(!nav.classList.contains('is-open'));
  nav.onclick = e => { if (e.target.closest('a')) toggle(false); };
}

async function init() {
  initMenu();
  initMediaDialog();
  initTrialForm();
  initGallery();
  initCompetitions();
  try {
    const info = await api.get('/api/info');
    renderTraining(info);
    renderPrices(info);
    renderReviews(info);
    renderContacts(info);
    initMerch(info.club);
  } catch (err) {
    toast('Не удалось загрузить данные клуба. Обновите страницу.');
  }
}

init();
