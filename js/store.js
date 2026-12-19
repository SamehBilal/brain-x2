/* Everything the app keeps, in this browser only (localStorage 'brain-state'), with undo and redo per board.

   state  — { version, settings: { lang, theme, flow }, boards: [board], current: boardId, customApps: [app] }
   board  — { id, name, created, brain: { x, y, name, color, glasses }, nodes: [node], edges: [edge], view: { x, y, k } }
   node   — { id, type: note|habit|joy|link|app|image|group, x, y, w, h, color, ...by type }
            note: text, pic          habit: title, emoji, days: { 'YYYY-MM-DD': true }
            joy: text, emoji, pic    link: title, url          app: app (an id from js/apps.js or customApps)
            image: pic or src, caption, tag ('' | 'need' | 'joy')                group: label (a frame; cards inside move with it)
            pic is a picture id in IndexedDB (js/pics.js); src is a picture's web address.
   app    — { id: 'c…', name, url, emoji, color, icon }   (an app of your own choosing, from any link)
   edge   — { id, from, to, color, label }   ('brain' is the brain's id) */
(function () {
  'use strict';
  const KEY = 'brain-state', VERSION = 1;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const day = (offset = 0) => {
    const d = new Date(); d.setDate(d.getDate() + offset); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };
  const SIZES = { note: [240, 150], habit: [230, 132], joy: [190, 150], link: [240, 84], app: [236, 104], image: [240, 240], group: [560, 380] };

  function node(type, data) {
    const [w, h] = SIZES[type] || [220, 120];
    return Object.assign({ id: uid(), type, x: 0, y: 0, w, h, color: '' }, data);
  }
  function edge(from, to, data) { return Object.assign({ id: uid(), from, to, color: '', label: '' }, data); }

  function board(name, starter) {
    const b = { id: uid(), name, created: new Date().toISOString(), brain: { x: 0, y: 0, name: '', color: 'pink', glasses: true }, nodes: [], edges: [], view: null };
    if (starter) {
      const ar = starter === 'ar';
      const put = (n, x, y) => { n.x = x - n.w / 2; n.y = y - n.h / 2; b.nodes.push(n); b.edges.push(edge('brain', n.id, { color: n.color })); return n; };
      put(node('app', { app: 'books', color: 'orange' }), -380, -170);
      put(node('habit', { title: ar ? 'أقرأ ٢٠ صفحة' : 'Read 20 pages', emoji: '📖', color: 'green', days: { [day(-1)]: true, [day(-2)]: true } }), 380, -170);
      put(node('joy', { text: ar ? 'قهوة الصباح' : 'Morning coffee', emoji: '☕', color: 'yellow' }), 360, 200);
      const n = put(node('note', { color: 'purple', text: ar
        ? 'أهلًا! هذا عقلك.\nاسحب من نقطة على حافة أي بطاقة لتوصيلها، وانقر مرتين على الخلفية لملاحظة جديدة.'
        : 'Hi! This is your brain.\nDrag from a dot on any card’s edge to connect it, and double-click the canvas for a new note.' }), -380, 210);
      n.h = 170;
    }
    return b;
  }

  function blank(lang) {
    const b = board(lang === 'ar' ? 'عقلي' : 'My brain', lang || 'en');
    return { version: VERSION, settings: { lang: lang || '', theme: 'night', flow: true }, boards: [b], current: b.id, customApps: [] };
  }

  function clean(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.boards) || !raw.boards.length) return null;
    const s = { version: VERSION, settings: Object.assign({ lang: '', theme: 'night', flow: true }, raw.settings), boards: [], current: raw.current, customApps: [] };
    for (const a of Array.isArray(raw.customApps) ? raw.customApps : []) {
      if (a && a.id && a.url) s.customApps.push({ id: String(a.id), name: String(a.name || a.url), url: String(a.url), emoji: String(a.emoji || ''), color: String(a.color || '#8b6cf6'), icon: String(a.icon || '') });
    }
    for (const b of raw.boards) {
      if (!b || !b.id) continue;
      const ids = new Set(['brain']);
      const nodes = (b.nodes || []).filter(n => n && n.id && SIZES[n.type] && !ids.has(n.id) && ids.add(n.id));
      s.boards.push({
        id: b.id, name: String(b.name || '…'), created: b.created || new Date().toISOString(),
        brain: Object.assign({ x: 0, y: 0, name: '', color: 'pink', glasses: true }, b.brain),
        nodes, edges: (b.edges || []).filter(e => e && e.id && ids.has(e.from) && ids.has(e.to) && e.from !== e.to),
        view: b.view || null
      });
    }
    if (!s.boards.length) return null;
    if (!s.boards.some(b => b.id === s.current)) s.current = s.boards[0].id;
    return s;
  }

  let state, saveTimer, past = [], future = [], last = '';
  try { state = clean(JSON.parse(localStorage.getItem(KEY))); } catch { state = null; }
  const fresh = !state;
  if (!state) state = blank(/^ar/i.test(navigator.language) ? 'ar' : 'en');

  const listeners = [];
  const snap = () => { const b = Store.board(); return JSON.stringify({ brain: b.brain, nodes: b.nodes, edges: b.edges }); };
  function write() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(KEY, JSON.stringify(state)); Store.full = false; }
    catch { Store.full = true; listeners.forEach(f => f('full')); }
  }
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(write, 250); };
  addEventListener('pagehide', write);

  const Store = window.Store = {
    uid, day, node, edge, fresh,
    get state() { return state; },
    board: () => state.boards.find(b => b.id === state.current),
    find: id => Store.board().nodes.find(n => n.id === id),
    on: f => listeners.push(f),
    save,

    // Call after any change worth undoing: remembers the board as it was before it.
    commit(why) {
      const now = snap();
      if (now !== last) { past.push(last); if (past.length > 120) past.shift(); future = []; last = now; }
      save(); listeners.forEach(f => f(why || 'change'));
    },
    canUndo: () => past.length > 0, canRedo: () => future.length > 0,
    undo() { if (!past.length) return; future.push(last); last = past.pop(); restore(last); },
    redo() { if (!future.length) return; past.push(last); last = future.pop(); restore(last); },

    switchTo(id) { if (!state.boards.some(b => b.id === id)) return; state.current = id; past = []; future = []; last = snap(); save(); listeners.forEach(f => f('board')); },
    addBoard(name) { const b = board(name); state.boards.push(b); Store.switchTo(b.id); return b; },
    removeBoard(id) {
      if (state.boards.length < 2) return;
      state.boards = state.boards.filter(b => b.id !== id);
      if (state.current === id) state.current = state.boards[0].id;
      Store.switchTo(state.current);
    },
    renameBoard(id, name) { const b = state.boards.find(x => x.id === id); if (b && name.trim()) { b.name = name.trim(); save(); listeners.forEach(f => f('boards')); } },
    setting(k, v) { state.settings[k] = v; save(); listeners.forEach(f => f('settings')); },

    removeNode(id) {
      const b = Store.board();
      b.nodes = b.nodes.filter(n => n.id !== id);
      b.edges = b.edges.filter(e => e.from !== id && e.to !== id);
    },
    connected: (a, z) => Store.board().edges.some(e => (e.from === a && e.to === z) || (e.from === z && e.to === a)),

    // The export carries its pictures with it, as data: URLs.
    async exportJSON() {
      const pictures = {};
      for (const id of Store.usedPics()) { const d = await Pics.dataURL(id); if (d) pictures[id] = d; }
      return JSON.stringify(Object.assign({}, state, { pictures }), null, 1);
    },
    async importJSON(text) {
      const raw = JSON.parse(text), s = clean(raw); if (!s) throw new Error('bad');
      for (const [id, d] of Object.entries(raw.pictures || {})) if (typeof d === 'string' && d.startsWith('data:image/')) await Pics.fromDataURL(d, id);
      // Imported boards (and apps) join the ones here; one with the same id replaces it.
      for (const b of s.boards) { const i = state.boards.findIndex(x => x.id === b.id); i >= 0 ? state.boards[i] = b : state.boards.push(b); }
      for (const a of s.customApps) { const i = state.customApps.findIndex(x => x.id === a.id); i >= 0 ? state.customApps[i] = a : state.customApps.push(a); }
      await Store.migrate();
      Store.switchTo(s.boards[0].id);
    },
    usedPics() {
      const used = new Set();
      for (const b of state.boards) for (const n of b.nodes) if (n.pic) used.add(n.pic);
      return used;
    },
    // Pictures kept inside cards by the first version (node.img, a data: URL) move to IndexedDB.
    async migrate() {
      let moved = false;
      for (const b of state.boards) for (const n of b.nodes) {
        if (typeof n.img === 'string' && n.img.startsWith('data:')) { try { n.pic = await Pics.fromDataURL(n.img); delete n.img; moved = true; } catch { } }
      }
      if (moved) { write(); last = snap(); }
    },

    // Apps of your own, from any link. They belong to every board.
    addApp(a) { const app = Object.assign({ id: 'c' + uid(), emoji: '', color: '#8b6cf6', icon: '' }, a); state.customApps.push(app); save(); listeners.forEach(f => f('apps')); return app; },
    updateApp(id, data) { const a = state.customApps.find(x => x.id === id); if (a) { Object.assign(a, data); save(); listeners.forEach(f => f('apps')); } },
    removeApp(id) {
      state.customApps = state.customApps.filter(a => a.id !== id);
      for (const b of state.boards) {
        const gone = new Set(b.nodes.filter(n => n.type === 'app' && n.app === id).map(n => n.id));
        b.nodes = b.nodes.filter(n => !gone.has(n.id));
        b.edges = b.edges.filter(e => !gone.has(e.from) && !gone.has(e.to));
      }
      past = []; future = []; last = snap(); save(); listeners.forEach(f => f("apps"));
    },

    // Habits
    streak(n) {
      let c = 0, i = n.days?.[day()] ? 0 : -1;
      while (n.days?.[day(i)]) { c++; i--; }
      return c;
    }
  };

  function restore(json) {
    const b = Store.board(), d = JSON.parse(json);
    b.brain = d.brain; b.nodes = d.nodes; b.edges = d.edges;
    save(); listeners.forEach(f => f('restore'));
  }
  last = snap();
})();
