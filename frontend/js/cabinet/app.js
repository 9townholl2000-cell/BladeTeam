// Личный кабинет: вход, шапка с пользователем и выбор экрана по роли
import { $, $$, esc, toast, initMediaDialog } from '../ui.js';
import { api, session } from '../api.js';
import { renderCoach } from './coach.js';
import { renderAthlete } from './athlete.js';
import { renderParent } from './parent.js';

const ROLES = {
  coach: { title: 'Тренер', render: renderCoach },
  athlete: { title: 'Спортсмен', render: renderAthlete },
  parent: { title: 'Родитель', render: renderParent }
};

function renderUserBox() {
  const user = session.user;
  $('#userBox').innerHTML = user
    ? `<span>${esc(user.name)} · ${ROLES[user.role]?.title || ''}</span><button class="btn btn--line btn--sm" id="logout">Выйти</button>`
    : '';
  if (user) $('#logout').onclick = logout;
}

function showLogin() {
  $('[data-tab=login]')?.click();   // после выхода всегда открываем вкладку «Вход»
  $('#roleView').hidden = true;
  $('#loginView').hidden = false;
  renderUserBox();
}

function logout() {
  session.clear();
  showLogin();
}

// Загружает данные роли и перерисовывает экран; передаётся в экраны как reload()
async function loadRole() {
  const user = session.user;
  const role = ROLES[user?.role];
  if (!role) return showLogin();
  $('#loginView').hidden = true;
  const view = $('#roleView');
  view.hidden = false;
  renderUserBox();
  try {
    const state = await api.get(`/api/${user.role}/state`);
    role.render(view, state, { user, reload: loadRole });
    addPasswordPanel(view);
  } catch (err) {
    view.innerHTML = `<p class="empty">${esc(err.message)}</p>`;
  }
}

async function enter(path, body, welcome) {
  const { token, user } = await api.post(path, body);
  session.save(token, user);
  toast(`${welcome}, ${user.name.split(' ')[0]}`);
  loadRole();
}

function initLogin() {
  const login = $('#loginForm'), register = $('#registerForm');

  // Вкладки «Вход» и «Регистрация»
  $$('[data-tab]').forEach(tab => tab.onclick = () => {
    const isLogin = tab.dataset.tab === 'login';
    $$('[data-tab]').forEach(t => { t.classList.toggle('is-active', t === tab); t.setAttribute('aria-selected', t === tab); });
    login.hidden = !isLogin;
    register.hidden = isLogin;
    $('#loginTitle').textContent = isLogin ? 'Вход в кабинет' : 'Регистрация';
  });

  // Родитель указывает ребёнка, спортсмен выбирает группу сам
  const toggleRole = () => {
    const role = register.role.value;
    $$('[data-for]', register).forEach(el => { el.hidden = el.dataset.for !== role; });
  };
  $$('input[name=role]', register).forEach(r => r.onchange = toggleRole);

  api.get('/api/info').then(({ groups }) => {
    $$('select[name$=roupId]', register).forEach(sel => { sel.innerHTML = groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join(''); });
  }).catch(() => {});

  // В демо-режиме (без базы) показываем подсказку с готовыми телефонами
  api.get('/api/health').then(h => { $('#demoBox').hidden = h.store !== 'memory'; }).catch(() => {});
  $('#demoRoles').onclick = e => {
    const b = e.target.closest('[data-phone]');
    if (!b) return;
    login.phone.value = b.dataset.phone;
    login.password.focus();
  };

  login.onsubmit = async e => {
    e.preventDefault();
    $('#loginMsg').textContent = '';
    try { await enter('/api/login', { phone: login.phone.value, password: login.password.value }, 'Добро пожаловать'); login.reset(); }
    catch (err) { $('#loginMsg').textContent = err.message; }
  };

  register.onsubmit = async e => {
    e.preventDefault();
    $('#registerMsg').textContent = '';
    try { await enter('/api/register', Object.fromEntries(new FormData(register)), 'Аккаунт создан'); register.reset(); toggleRole(); }
    catch (err) { $('#registerMsg').textContent = err.message; }
  };
}

// Блок смены пароля внизу любого кабинета
function addPasswordPanel(view) {
  const panels = view.querySelector('.panels');
  if (!panels) return;
  panels.insertAdjacentHTML('beforeend', `
    <form class="panel panel--wide" id="passwordForm">
      <h2>Пароль <small>смена пароля для входа</small></h2>
      <div class="inline-form">
        <input class="input" type="password" name="current" placeholder="Текущий пароль" autocomplete="current-password" required>
        <input class="input" type="password" name="next" placeholder="Новый пароль, от 6 символов" autocomplete="new-password" minlength="6" required>
        <button class="btn">Сменить</button>
      </div>
    </form>`);
  $('#passwordForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await api.post('/api/password', { current: e.target.current.value, next: e.target.next.value });
      e.target.reset();
      toast('Пароль изменён');
    } catch (err) { toast(err.message); }
  };
}

window.addEventListener('session:expired', () => { toast('Сессия истекла, войдите снова'); showLogin(); });
initMediaDialog();
initLogin();
session.user ? loadRole() : showLogin();
