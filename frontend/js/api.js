// Запросы к API. Адреса относительные (/api/...), поэтому сайт работает за nginx на любом домене.
const TOKEN_KEY = 'bt_token';
const USER_KEY = 'bt_user';

const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* приватный режим */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* приватный режим */ } }
};

export const session = {
  get token() { return storage.get(TOKEN_KEY); },
  get user() { try { return JSON.parse(storage.get(USER_KEY) || 'null'); } catch { return null; } },
  save(token, user) { storage.set(TOKEN_KEY, token); storage.set(USER_KEY, JSON.stringify(user)); },
  clear() { storage.remove(TOKEN_KEY); storage.remove(USER_KEY); }
};

async function request(url, { method = 'GET', body, headers = {} } = {}) {
  const isJson = body !== undefined && !(body instanceof Blob);
  const res = await fetch(url, {
    method,
    headers: {
      ...(isJson ? { 'Content-Type': 'application/json' } : {}),
      ...(session.token ? { Authorization: `Bearer ${session.token}` } : {}),
      ...headers
    },
    body: isJson ? JSON.stringify(body) : body
  }).catch(() => { throw new Error('Нет связи с сервером'); });

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && session.token) {
    session.clear();
    window.dispatchEvent(new Event('session:expired'));
  }
  if (!res.ok) throw new Error(data.error || `Ошибка ${res.status}`);
  return data;
}

export const api = {
  get: url => request(url),
  post: (url, body) => request(url, { method: 'POST', body }),
  del: url => request(url, { method: 'DELETE' }),
  upload: (url, file, headers) => request(url, { method: 'POST', body: file, headers: { 'Content-Type': 'video/mp4', ...headers } })
};
