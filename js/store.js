/* Everything the app keeps, in this browser only (localStorage 'brain-state'), with undo and redo per board.

   state  — { version, settings: { lang, theme, flow }, boards: [board], current: boardId }
   board  — { id, name, created, brain: { x, y, name, color, glasses }, nodes: [node], edges: [edge], view: { x, y, k } }
   node   — { id, type: note|habit|joy|link|app, x, y, w, h, color, ...by type }
            note: text, img          habit: title, emoji, days: { 'YYYY-MM-DD': true }
            joy: text, emoji, img    link: title, url          app: app (an id from js/apps.js)
   edge   — { id, from, to, color, label }   ('brain' is the brain's id) */
(function () {
  'use strict';
  const KEY = 'brain-state', VERSION = 1;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const day = (offset = 0) => {
    const d = new Date(); d.setDate(d.getDate() + offset); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };
  const SIZES = { note: [240, 150], habit: [230, 132], joy: [190, 150], link: [240, 84], app: [236, 104] };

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
    return { version: VERSION, settings: { lang: lang || '', theme: 'night', flow: true }, boards: [b], current: b.id };
  }

  function clean(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.boards) || !raw.boards.length) return null;
    const s = { version: VERSION, settings: Object.assign({ lang: '', theme: 'night', flow: true }, raw.settings), boards: [], current: raw.current };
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

    exportJSON: () => JSON.stringify(state, null, 1),
    importJSON(text) {
      const s = clean(JSON.parse(text)); if (!s) throw new Error('bad');
      // Imported boards join the ones here; one with the same id replaces it.
      for (const b of s.boards) { const i = state.boards.findIndex(x => x.id === b.id); i >= 0 ? state.boards[i] = b : state.boards.push(b); }
      Store.switchTo(s.boards[0].id);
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
