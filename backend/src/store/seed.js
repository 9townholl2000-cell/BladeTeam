// Демо-данные. Телефоны совпадают с демо-пользователями в базе Supabase.
// Цены, тренер и материалы взяты со старого сайта клуба и 2ГИС; ученики и вес вымышлены.
const iso = d => d.toISOString().slice(0, 10);
const daysFrom = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

// Демо-посещаемость: тренировки по вт и чт за последние 5 месяцев, у каждого спортсмена свой процент явки
function demoSessions() {
  const sessions = [], marks = [];
  const rate = { 1: 0.85, 2: 0.7, 3: 0.5 };          // athleteId -> вероятность прийти
  const group = { 1: 1, 2: 2, 3: 1 };
  let id = 0, n = 0;
  for (let back = 150; back >= 1; back--) {
    const d = new Date(); d.setDate(d.getDate() - back);
    if (![2, 4].includes(d.getDay())) continue;
    for (const groupId of [1, 2]) {
      id += 1;
      sessions.push({ id, groupId, date: iso(d) });
      for (const athleteId of [1, 2, 3].filter(a => group[a] === groupId)) {
        n += 1;
        marks.push({ sessionId: id, athleteId, present: ((n * 37) % 100) / 100 < rate[athleteId] });
      }
    }
  }
  return { sessions, marks };
}

module.exports = {
  ...demoSessions(),
  competitions: [
    { id: 1, title: 'Открытый турнир по ММА «Сибирский вызов»', discipline: 'ММА', date: daysFrom(34), city: 'Новосибирск', note: 'Взвешивание накануне, регистрация у тренера' },
    { id: 2, title: 'Первенство области по боевому самбо', discipline: 'Боевое самбо', date: daysFrom(62), city: 'Новосибирск', note: '' },
    { id: 3, title: 'Кубок Сибири по панкратиону', discipline: 'Панкратион', date: daysFrom(95), city: 'Кемерово', note: 'Выезд командой' },
    { id: 4, title: 'Турнир по джиу-джитсу', discipline: 'Джиу-джитсу', date: daysFrom(120), city: 'Томск', note: '' }
  ],
  groups: [
    { id: 1, name: 'Взрослая группа ММА' },
    { id: 2, name: 'Детская группа ММА' }
  ],
  users: [
    { id: 1, name: 'Магомед Цечоев', phone: '+79001112233', role: 'coach' },
    { id: 2, name: 'Артём Волков', phone: '+79002223344', role: 'athlete' },
    { id: 3, name: 'Ирина Соколова', phone: '+79003334455', role: 'parent' },
    { id: 4, name: 'Миша Соколов', phone: '+79004445566', role: 'athlete' },
    { id: 5, name: 'Денис Карпов', phone: '+79005556677', role: 'athlete' }
  ],
  athletes: [
    { id: 1, userId: 2, parentId: null, groupId: 1 },
    { id: 2, userId: 4, parentId: 3, groupId: 2 },
    { id: 3, userId: 5, parentId: null, groupId: 1 }
  ],
  subscriptions: [
    { athleteId: 1, paid: true, validUntil: '2026-12-31' },
    { athleteId: 2, paid: true, validUntil: '2026-12-20' },
    { athleteId: 3, paid: false, validUntil: '2026-11-30' }
  ],
  weights: [
    { id: 1, athleteId: 1, date: '06.11', weight: 79.4 },
    { id: 2, athleteId: 1, date: '13.11', weight: 78.8 },
    { id: 3, athleteId: 1, date: '20.11', weight: 78.1 },
    { id: 4, athleteId: 1, date: '27.11', weight: 77.6 },
    { id: 5, athleteId: 1, date: '04.12', weight: 77.0 }
  ],
  videos: [
    { id: 1, title: 'Выход от плотного захвата у клетки', duration: 12, thumb: '/assets/img/posters/razbor-12s.jpg', video: '/assets/video/razbor-12s.mp4', tag: 'Борьба' },
    { id: 2, title: 'Подхват под две ноги', duration: 15, thumb: '/assets/img/posters/razbor-15s.jpg', video: '/assets/video/razbor-15s.mp4', tag: 'Борьба' }
  ],
  gallery: [
    { id: 1, groupId: 2, title: 'Тренировка малышей', photo: '/assets/img/posters/kids-training.jpg', video: '/assets/video/kids-training.mp4', date: '2026-11-28' },
    { id: 2, groupId: 2, title: 'Проход в ноги для малышей', photo: '/assets/img/posters/kids-razbor.jpg', video: '/assets/video/kids-razbor.mp4', date: '2026-11-21' },
    { id: 3, groupId: 1, title: 'Персональная тренировка', photo: '/assets/img/posters/personal-adult.jpg', video: '/assets/video/personal-adult.mp4', date: '2026-11-19' },
    { id: 4, groupId: 1, title: 'Группа ММА Blade Team', photo: '/assets/img/group.jpg', video: null, date: '2026-11-14' }
  ],
  merch: [
    { id: 1, name: 'Клубное худи', price: 5500, image: '/assets/img/merch/hoodie.jpg' },
    { id: 2, name: 'Футболка оверсайз', price: 2700, image: '/assets/img/merch/tshirt.jpg' }
  ],
  orders: [
    { id: 1, userId: 3, productId: 1, size: 'M', qty: 1 }
  ],
  trials: [
    { id: 1, name: 'Олег', phone: '+79131234567', groupId: 1 }
  ],
  alerts: [
    { id: 1, parentId: 3, athleteId: 2, text: 'Опоздаем на 15 минут', time: '12:41' }
  ]
};
