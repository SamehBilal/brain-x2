/* My other apps, the ones a board can plug into its brain.
   On samehbilal.github.io they all share one origin with this app, so their saved data can be read here
   (read only, never written) and shown on each app's card. Anywhere else the cards simply link to them. */
(function () {
  'use strict';

  // Served next to the others (GitHub Pages project path, or tools/serve.js): link relatively. Else: the live site.
  const BASE = /\/brain-x2\//.test(location.pathname) ? '../' : 'https://samehbilal.github.io/';

  // A database is only opened if it already exists: opening a missing one would create it empty
  // and break that app's own first start (its upgrade step would never run).
  async function idbAll(name, store) {
    try {
      if (!indexedDB.databases) return null;
      const list = await indexedDB.databases();
      if (!list.some(d => d.name === name)) return null;
      const db = await new Promise((ok, no) => {
        const r = indexedDB.open(name);
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
        r.onblocked = () => no(new Error('blocked'));
      });
      try {
        if (!db.objectStoreNames.contains(store)) return null;
        return await new Promise((ok, no) => {
          const req = db.transaction(store, 'readonly').objectStore(store).getAll();
          req.onsuccess = () => ok(req.result || []);
          req.onerror = () => no(req.error);
        });
      } finally { db.close(); }
    } catch { return null; }
  }
  const json = key => { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; } };
  const n = x => Number(x || 0).toLocaleString(document.documentElement.lang === 'ar' ? 'ar-EG' : 'en');
  const both = (en, ar) => ({ en, ar });

  const APPS = [
    {
      id: 'books', path: 'books/', icon: 'books/assets/icons/maktabty-192.png', emoji: '📚', color: '#d08c3a',
      name: both('Maktabty', 'مكتبتي'), tag: both('My books', 'كتبي'),
      async peek() {
        const r = await idbAll('my-library', 'books'); if (!r || !r.length) return null;
        const have = r.filter(b => b.own === 'yes').length, buy = r.filter(b => b.own === 'no').length;
        return both(`${n(have)} books · ${n(buy)} to buy`, `${n(have)} كتاب · ${n(buy)} للشراء`);
      }
    },
    {
      id: 'figures', path: 'figures/', icon: 'figures/assets/icons/mogassamaty-192.png', emoji: '🦸', color: '#e0565b',
      name: both('Mogassamaty', 'مجسماتي'), tag: both('My figures', 'مجسماتي'),
      async peek() {
        const r = await idbAll('my-figures', 'figures'); if (!r || !r.length) return null;
        const have = r.filter(f => f.own === 'yes').length;
        return both(`${n(have)} on the shelf`, `${n(have)} على الرف`);
      }
    },
    {
      id: 'music', path: 'music/', icon: 'music/assets/icons/samai-192.png', emoji: '🎧', color: '#7b6cf6',
      name: both("Samā'ī", 'سماعي'), tag: both('Music & Quran', 'موسيقى وقرآن'),
      async peek() {
        const a = await idbAll('samai', 'albums'), t = await idbAll('samai', 'tracks');
        if (!a && !t) return null;
        return both(`${n(a?.length)} albums · ${n(t?.length)} tracks`, `${n(a?.length)} ألبوم · ${n(t?.length)} مقطع`);
      }
    },
    {
      id: 'debts', path: 'debts/', icon: 'debts/assets/img/icons/icon-192.png', emoji: '💸', color: '#e8b34b',
      name: both('Debts', 'ديوني'), tag: both('What I owe', 'ما عليّ'),
      async peek() {
        const s = json('debts-state'); if (!s || !Array.isArray(s.debts)) return null;
        const bal = d => Math.max(0, (d.entries || []).reduce((b, e) => b + (e.type === 'borrow' ? +e.amount : -e.amount), +d.amount || 0));
        const open = s.debts.filter(d => bal(d) > 0), sum = open.reduce((a, d) => a + bal(d), 0);
        if (!open.length) return both('Debt-free 🎉', 'بلا ديون 🎉');
        return both(`${n(open.length)} open · ${n(Math.round(sum))} left`, `${n(open.length)} مفتوح · ${n(Math.round(sum))} متبقٍ`);
      }
    },
    {
      id: 'book-list', path: 'book-list/', icon: 'book-list/assets/img/icons/icon-192.png', emoji: '🛒', color: '#3aa8a0',
      name: both('Book List', 'قائمة الكتب'), tag: both('For the book fair', 'لمعرض الكتاب'),
      async peek() {
        const s = json('bl-lists'); if (!s || typeof s !== 'object') return null;
        const lists = s.lists && typeof s.lists === 'object' ? s.lists : s;
        let total = 0; for (const k in lists) if (Array.isArray(lists[k])) total += lists[k].length;
        return both(`${n(total)} books planned`, `${n(total)} كتاب في القوائم`);
      }
    },
    {
      id: 'watch', path: 'my-anime-list/', icon: 'my-anime-list/assets/icons/icon-192.png', emoji: '🎬', color: '#4f8df5',
      name: both('My Watch List', 'قائمة المشاهدة'), tag: both('Anime, series, movies', 'أنمي ومسلسلات وأفلام'),
      async peek() {
        const s = json('my-anime-list:v1'); if (!Array.isArray(s)) return null;
        return both(`${n(s.length)} titles`, `${n(s.length)} عنوان`);
      }
    },
    {
      id: 'top-100', path: 'top-100/', icon: 'top-100/assets/icons/icon-192.png', emoji: '🏆', color: '#2fb36b',
      name: both('Top 100 Egypt', 'أفضل ١٠٠ في مصر'), tag: both('The best of everything', 'الأفضل في كل شيء'),
      peek: async () => null
    }
  ];

  // An app of your own (Store.state.customApps), shaped like the ones above.
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
  function custom(c) {
    let fav = '';
    try { fav = new URL('/favicon.ico', c.url).href; } catch { }
    return {
      id: c.id, custom: true, href: c.url, iconUrl: c.icon || fav, emoji: c.emoji || '🔗', color: c.color || '#8b6cf6',
      name: both(c.name, c.name), tag: both(host(c.url), host(c.url)), peek: async () => null
    };
  }
  const mine = () => (window.Store?.state.customApps || []).map(custom);

  const cache = {};
  window.Apps = {
    list: APPS,
    all: () => [...APPS, ...mine()],
    mine,
    get: id => APPS.find(a => a.id === id) || mine().find(a => a.id === id),
    url: a => a.custom ? a.href : BASE + a.path,
    icon: a => a.custom ? a.iconUrl : BASE + a.icon,
    host,
    // The stat line, fetched once per page load (refresh() forgets it).
    stat(id) {
      const a = this.get(id); if (!a) return Promise.resolve(null);
      return cache[id] || (cache[id] = a.peek().catch(() => null));
    },
    refresh() { for (const k in cache) delete cache[k]; }
  };
})();
