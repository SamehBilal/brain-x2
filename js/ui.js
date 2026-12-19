/* Everything around the board: the side panel (boards, my apps, today's habits, theme, language,
   export and import), the dock of cards to add, the zoom rail, dialogs and toasts. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const html = document.documentElement;
  const S = () => Store.state.settings;

  /* ---------- dialogs ---------- */
  const askDlg = $('#ask');
  function ask(label, value = '', { confirm = false } = {}) {
    return new Promise(ok => {
      askDlg.querySelector('.ask-label').textContent = label;
      const inp = askDlg.querySelector('input');
      inp.hidden = confirm; inp.value = value || '';
      askDlg.querySelector('[value="ok"]').textContent = confirm ? T('delete') : 'OK';
      askDlg.querySelector('[value="ok"]').classList.toggle('danger', confirm);
      askDlg.returnValue = '';
      askDlg.showModal();
      if (!confirm) { inp.focus(); inp.select(); }
      askDlg.onclose = () => ok(askDlg.returnValue === 'ok' ? (confirm ? true : inp.value) : null);
    });
  }
  askDlg.querySelector('form').addEventListener('submit', e => { e.preventDefault(); askDlg.close(e.submitter?.value || 'ok'); });

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 2600);
  }

  // A small burst of colour when a habit is ticked.
  function cheer(el) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect(), colors = ['#e95ba8', '#f2883b', '#e9c13b', '#3fb767', '#4a86f0', '#9b6cf2'];
    for (let i = 0; i < 18; i++) {
      const p = document.createElement('i'); p.className = 'confetti';
      const a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 70;
      p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 30}px`;
      document.body.append(p); setTimeout(() => p.remove(), 900);
    }
  }

  /* ---------- side panel ---------- */
  function renderBoards() {
    $('#board-list').innerHTML = Store.state.boards.map(b => `
      <li class="${b.id === Store.state.current ? 'on' : ''}" data-board="${b.id}">
        <button class="board-btn" dir="auto">${esc(b.name)}<small>${b.nodes.length}</small></button>
        <button class="mini" data-rename title="${esc(T('rename'))}"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg></button>
        ${Store.state.boards.length > 1 ? `<button class="mini" data-remove title="${esc(T('delete'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>` : ''}
      </li>`).join('');
    $('#board-title').textContent = Store.board().name;
  }
  $('#board-list').addEventListener('click', async e => {
    const li = e.target.closest('li'); if (!li) return;
    const id = li.dataset.board, b = Store.state.boards.find(x => x.id === id);
    if (e.target.closest('[data-rename]')) { const n = await ask(T('boardName'), b.name); if (n) Store.renameBoard(id, n); }
    else if (e.target.closest('[data-remove]')) { if (await ask(T('deleteBoard'), '', { confirm: true })) Store.removeBoard(id); }
    else if (id !== Store.state.current) { Store.switchTo(id); if (innerWidth < 800) side(false); }
  });
  $('#new-board').addEventListener('click', async () => { const n = await ask(T('boardName'), T('untitled')); if (n) Store.addBoard(n.trim() || T('untitled')); });
  $('#board-title').addEventListener('dblclick', async () => { const b = Store.board(), n = await ask(T('boardName'), b.name); if (n) Store.renameBoard(b.id, n); });

  function renderApps() {
    const on = new Set(Store.board().nodes.filter(n => n.type === 'app').map(n => n.app));
    $('#app-list').innerHTML = Apps.list.map(a => `
      <li><label>
        <input type="checkbox" data-app="${a.id}" ${on.has(a.id) ? 'checked' : ''}>
        <span class="app-icon sm" style="--c:${a.color}"><img src="${esc(Apps.icon(a))}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'${a.emoji}'}))"></span>
        <span class="app-meta"><b>${esc(T.pick(a.name))}</b><small data-side-stat="${a.id}">${esc(T.pick(a.tag))}</small></span>
        <span class="toggle"></span>
      </label></li>`).join('');
    for (const a of Apps.list) Apps.stat(a.id).then(s => { const el = $(`[data-side-stat="${a.id}"]`); if (el && s) el.textContent = T.pick(s); });
  }
  $('#app-list').addEventListener('change', e => {
    const id = e.target.dataset.app; if (!id) return;
    if (e.target.checked) plugApp(id);
    else { for (const n of Store.board().nodes.filter(n => n.type === 'app' && n.app === id)) Store.removeNode(n.id); Store.commit('unplug'); }
  });
  function plugApp(id) {
    const a = Apps.get(id);
    const n = Store.board().nodes.find(n => n.type === 'app' && n.app === id);
    if (n) { Board.select({ kind: 'node', id: n.id }); return; }
    Board.select(null);
    Board.add('app', { app: id, color: a.color }, { parent: 'brain' });
  }

  function renderToday() {
    const habits = Store.board().nodes.filter(n => n.type === 'habit'), d = Store.day();
    const done = habits.filter(h => h.days?.[d]).length;
    $('#today-count').textContent = habits.length ? `${done}/${habits.length}` : '';
    $('#today-list').innerHTML = habits.length ? habits.map(h => `
      <li><label><input type="checkbox" data-habit="${h.id}" ${h.days?.[d] ? 'checked' : ''}>
        <span class="tick"></span><span dir="auto">${esc(h.emoji || '✅')} ${esc(h.title || T('newHabit'))}</span>
        <small>🔥${Store.streak(h)}</small></label></li>`).join('')
      : `<li class="empty">${esc(T('noHabits'))}</li>`;
  }
  $('#today-list').addEventListener('change', e => {
    const n = Store.find(e.target.dataset.habit); if (!n) return;
    n.days = n.days || {};
    if (e.target.checked) n.days[Store.day()] = true; else delete n.days[Store.day()];
    Store.commit('habit');
  });

  function side(open) {
    const v = open ?? !html.classList.contains('side-open');
    html.classList.toggle('side-open', v);
    try { localStorage.setItem('brain-side', v ? '1' : '0'); } catch { }
  }
  $$('[data-side-toggle]').forEach(b => b.addEventListener('click', () => side()));
  $('#scrim').addEventListener('click', () => side(false));

  /* ---------- settings ---------- */
  function applySettings() {
    T.lang = S().lang || (/^ar/i.test(navigator.language) ? 'ar' : 'en');
    html.dataset.theme = S().theme;
    html.classList.toggle('flow', S().flow !== false);
    $('#theme').innerHTML = T.themes.map(t => `<option value="${t}" ${S().theme === t ? 'selected' : ''}>${esc(T('themes.' + t))}</option>`).join('');
    $('#flow').checked = S().flow !== false;
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(html).getPropertyValue('--bg').trim() || '#1e1e1e';
    translate();
  }
  function translate() {
    $$('[data-t]').forEach(el => el.textContent = T(el.dataset.t));
    $$('[data-tt]').forEach(el => { el.title = T(el.dataset.tt); el.setAttribute('aria-label', T(el.dataset.tt)); });
    $('#lang').textContent = T('language');
    $('#help .help-body').innerHTML = T('helpBody');
    document.title = T('app');
  }
  $('#theme').addEventListener('change', e => Store.setting('theme', e.target.value));
  $('#flow').addEventListener('change', e => Store.setting('flow', e.target.checked));
  $('#lang').addEventListener('click', () => Store.setting('lang', T.lang === 'ar' ? 'en' : 'ar'));

  $('#export').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([Store.exportJSON()], { type: 'application/json' }));
    a.download = `brain-${Store.day()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#import').addEventListener('click', () => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
    i.onchange = async () => { try { Store.importJSON(await i.files[0].text()); toast(T('imported')); } catch { toast(T('badFile')); } };
    i.click();
  });

  /* ---------- dock & rail ---------- */
  $('#dock').addEventListener('click', async e => {
    const b = e.target.closest('[data-add]'); if (!b) return;
    const t = b.dataset.add;
    if (t === 'note') Board.add('note', {}, { edit: true });
    else if (t === 'habit') Board.add('habit', { emoji: '✅', color: 'green', days: {} }, { edit: true });
    else if (t === 'joy') Board.add('joy', { emoji: '😊', color: 'yellow' }, { edit: true });
    else if (t === 'link') { const u = await ask(T('urlPrompt'), 'https://'); if (u && u !== 'https://') Board.add('link', { url: /^[a-z]+:/i.test(u) ? u : 'https://' + u, title: '', color: 'blue' }, { edit: true }); }
    else if (t === 'app') openAppPicker();
    else if (t === 'arrange') Board.arrange();
  });
  function openAppPicker() {
    const on = new Set(Store.board().nodes.filter(n => n.type === 'app').map(n => n.app));
    const d = $('#apps');
    d.querySelector('.app-grid').innerHTML = Apps.list.map(a => `
      <button class="app-pick${on.has(a.id) ? ' on' : ''}" data-pick="${a.id}" style="--c:${a.color}">
        <span class="app-icon"><img src="${esc(Apps.icon(a))}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'${a.emoji}'}))"></span>
        <b>${esc(T.pick(a.name))}</b><small>${esc(on.has(a.id) ? T('onBoard') : T.pick(a.tag))}</small>
      </button>`).join('');
    d.showModal();
  }
  $('#apps').addEventListener('click', e => {
    const b = e.target.closest('[data-pick]');
    if (b) { $('#apps').close(); plugApp(b.dataset.pick); }
    else if (e.target === $('#apps')) $('#apps').close();
  });

  $('#rail').addEventListener('click', e => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    ({
      in: () => Board.zoom(1.25), out: () => Board.zoom(1 / 1.25), home: () => Board.home(), fit: () => Board.fit(),
      undo: () => Store.undo(), redo: () => Store.redo(), help: () => $('#help').showModal()
    })[b.dataset.do]?.();
  });
  $$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && d.id !== 'ask') d.close(); }));

  function renderRail() {
    $('[data-do="undo"]').disabled = !Store.canUndo();
    $('[data-do="redo"]').disabled = !Store.canRedo();
  }

  /* ---------- keep it all in step ---------- */
  function all() { renderBoards(); renderApps(); renderToday(); renderRail(); }
  Store.on(why => {
    if (why === 'full') return toast(T('full'));
    if (why === 'settings') { applySettings(); all(); Board.render(); return; }
    all();
  });

  // A new day: habits reset their "today".
  let today = Store.day();
  setInterval(() => { if (Store.day() !== today) { today = Store.day(); Board.render(); renderToday(); } }, 60000);
  // Coming back from another app: its numbers may have changed.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { Board.refreshStats(); renderApps(); } });

  window.UI = { ask, toast, cheer };

  // start
  let sideSaved = null; try { sideSaved = localStorage.getItem('brain-side'); } catch { }
  html.classList.toggle('side-open', sideSaved ? sideSaved === '1' : innerWidth >= 900);
  applySettings();
  all();
  Board.showBoard();
  requestAnimationFrame(() => html.classList.add('ready'));

  if ('serviceWorker' in navigator && !/^(localhost|127\.|\[::1\])/.test(location.hostname) || /[?&]sw\b/.test(location.search)) {
    navigator.serviceWorker?.register('sw.js').catch(() => { });
  }
})();
