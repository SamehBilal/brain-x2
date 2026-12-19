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
  // Enter submits with OK; ✕ (a plain button, so Enter never picks it) closes without.
  askDlg.querySelector('form').addEventListener('submit', e => { e.preventDefault(); askDlg.close('ok'); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-close]'); if (b) b.closest('dialog').close('cancel'); });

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

  const iconHTML = a => { const src = Apps.icon(a); return src ? `<img src="${esc(src)}" alt="" draggable="false" data-fallback="${esc(a.emoji)}">` : `<b>${esc(a.emoji)}</b>`; };
  function renderApps() {
    const on = new Set(Store.board().nodes.filter(n => n.type === 'app').map(n => n.app));
    $('#app-list').innerHTML = Apps.all().map(a => `
      <li class="${a.custom ? 'mine' : ''}"><label>
        <input type="checkbox" data-app="${esc(a.id)}" ${on.has(a.id) ? 'checked' : ''}>
        <span class="app-icon sm" style="--c:${esc(a.color)}">${iconHTML(a)}</span>
        <span class="app-meta"><b dir="auto">${esc(T.pick(a.name))}</b><small data-side-stat="${esc(a.id)}" dir="auto">${esc(T.pick(a.tag))}</small></span>
        ${a.custom ? `<button class="mini" data-edit-app="${esc(a.id)}" title="${esc(T('edit'))}"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg></button>
          <button class="mini" data-remove-app="${esc(a.id)}" title="${esc(T('delete'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>` : ''}
        <span class="toggle"></span>
      </label></li>`).join('') +
      `<li><button class="add-app" id="add-app"><span class="app-icon sm">＋</span><span class="app-meta"><b>${esc(T('otherApp'))}</b><small>${esc(T('otherAppHint'))}</small></span></button></li>`;
    for (const a of Apps.list) Apps.stat(a.id).then(s => { const el = $(`[data-side-stat="${a.id}"]`); if (el && s) el.textContent = T.pick(s); });
  }
  $('#app-list').addEventListener('click', async e => {
    const ed = e.target.closest('[data-edit-app]'), rm = e.target.closest('[data-remove-app]');
    if (ed) { e.preventDefault(); openAppForm(Store.state.customApps.find(a => a.id === ed.dataset.editApp)); }
    else if (rm) { e.preventDefault(); if (await ask(T('removeApp'), '', { confirm: true })) Store.removeApp(rm.dataset.removeApp); }
    else if (e.target.closest('#add-app')) openAppForm();
  });
  $('#app-list').addEventListener('change', e => {
    const id = e.target.dataset.app; if (!id) return;
    if (e.target.checked) plugApp(id);
    else { for (const n of Store.board().nodes.filter(n => n.type === 'app' && n.app === id)) Store.removeNode(n.id); Store.commit('unplug'); }
  });
  function plugApp(id) {
    const a = Apps.get(id); if (!a) return;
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
    $$('[data-tp]').forEach(el => { if (T(el.dataset.tp) !== el.dataset.tp) el.placeholder = T(el.dataset.tp); });
    $('#lang').textContent = T('language');
    $('#help .help-body').innerHTML = T('helpBody');
    document.title = T('app');
  }
  $('#theme').addEventListener('change', e => Store.setting('theme', e.target.value));
  $('#flow').addEventListener('change', e => Store.setting('flow', e.target.checked));
  $('#lang').addEventListener('click', () => Store.setting('lang', T.lang === 'ar' ? 'en' : 'ar'));

  $('#export').addEventListener('click', async () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([await Store.exportJSON()], { type: 'application/json' }));
    a.download = `brain-${Store.day()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#import').addEventListener('click', () => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
    i.onchange = async () => { try { await Store.importJSON(await i.files[0].text()); toast(T('imported')); } catch { toast(T('badFile')); } };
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
    else if (t === 'picture') Board.pickFiles(files => Board.addPictures(files), true);
    else if (t === 'group') Board.hasSelection() ? Board.groupSelection() : Board.add('group', { label: '' }, { edit: true });
    else if (t === 'arrange') Board.arrange();
  });
  function openAppPicker() {
    const on = new Set(Store.board().nodes.filter(n => n.type === 'app').map(n => n.app));
    const d = $('#apps');
    d.querySelector('.app-grid').innerHTML = Apps.all().map(a => `
      <button class="app-pick${on.has(a.id) ? ' on' : ''}" data-pick="${esc(a.id)}" style="--c:${esc(a.color)}">
        <span class="app-icon">${iconHTML(a)}</span>
        <b dir="auto">${esc(T.pick(a.name))}</b><small dir="auto">${esc(on.has(a.id) ? T('onBoard') : T.pick(a.tag))}</small>
      </button>`).join('') +
      `<button class="app-pick other" data-other><span class="app-icon">＋</span><b>${esc(T('otherApp'))}</b><small>${esc(T('otherAppHint'))}</small></button>`;
    d.showModal();
  }
  $('#apps').addEventListener('click', e => {
    const b = e.target.closest('[data-pick]');
    if (b) { $('#apps').close(); plugApp(b.dataset.pick); }
    else if (e.target.closest('[data-other]')) { $('#apps').close(); openAppForm(); }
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

  /* ---------- an app from any link ---------- */
  const formDlg = $('#app-form'), form = formDlg.querySelector('form');
  const FORM_COLORS = ['#8b6cf6', '#4a86f0', '#2fb8c8', '#3fb767', '#e9c13b', '#f2883b', '#e5484d', '#e95ba8', '#6b7280'];
  let formIcon = '', formColor = FORM_COLORS[0];
  const fixUrl = u => { u = (u || '').trim(); return u && !/^[a-z][a-z0-9+.-]*:/i.test(u) ? 'https://' + u : u; };
  function formPreview() {
    const url = fixUrl(form.url.value), emoji = form.emoji.value.trim() || '🔗';
    let src = formIcon; if (!src && url) try { src = new URL('/favicon.ico', url).href; } catch { }
    $('#form-icon').style.setProperty('--c', formColor);
    $('#form-icon').innerHTML = src ? `<img src="${esc(src)}" alt="" data-fallback="${esc(emoji)}">` : `<b>${esc(emoji)}</b>`;
    formDlg.querySelectorAll('.form-colors button').forEach(b => b.classList.toggle('on', b.dataset.c === formColor));
  }
  function openAppForm(app) {
    formDlg.querySelector('.form-title').textContent = T(app ? 'editApp' : 'newApp');
    form.name.value = app?.name || ''; form.url.value = app?.url || ''; form.emoji.value = app?.emoji || '';
    formIcon = app?.icon || ''; formColor = app?.color || FORM_COLORS[Store.state.customApps.length % FORM_COLORS.length];
    formDlg.querySelector('.form-colors').innerHTML = FORM_COLORS.map(c => `<button type="button" class="sw" data-c="${c}" style="--s:${c}"></button>`).join('');
    formPreview();
    formDlg.returnValue = '';
    formDlg.showModal();
    form.name.focus();
    formDlg.onclose = () => {
      if (formDlg.returnValue !== 'ok') return;
      const data = { name: form.name.value.trim(), url: fixUrl(form.url.value), emoji: form.emoji.value.trim(), icon: formIcon, color: formColor };
      if (app) Store.updateApp(app.id, data);
      else { const a = Store.addApp(data); plugApp(a.id); }
    };
  }
  form.addEventListener('input', formPreview);
  form.addEventListener('submit', e => {
    e.preventDefault();
    let ok = false;
    try { const u = new URL(fixUrl(form.url.value)); ok = /^https?:$/.test(u.protocol) && (u.hostname.includes('.') || u.hostname === 'localhost'); } catch { }
    if (!form.name.value.trim()) return form.name.focus();
    if (!ok) { toast(T('badLink')); return form.url.focus(); }
    formDlg.close('ok');
  });
  formDlg.querySelector('.form-colors').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { formColor = b.dataset.c; formPreview(); } });
  $('#form-clear').addEventListener('click', () => { formIcon = ''; formPreview(); });
  $('#form-upload').addEventListener('click', () => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
    i.onchange = () => {
      const f = i.files[0]; if (!f) return;
      const img = new Image(), url = URL.createObjectURL(f);
      img.onload = () => { // a small square, kept with the app
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const k = Math.max(128 / img.width, 128 / img.height), w = img.width * k, h = img.height * k;
        c.getContext('2d').drawImage(img, (128 - w) / 2, (128 - h) / 2, w, h);
        URL.revokeObjectURL(url); formIcon = c.toDataURL('image/png'); formPreview();
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast(T('notPicture')); };
      img.src = url;
    };
    i.click();
  });

  // A picture that won't load (an app's icon, a site's favicon) shows its emoji instead.
  addEventListener('error', e => {
    const t = e.target;
    if (t && t.tagName === 'IMG' && t.dataset.fallback != null) t.replaceWith(Object.assign(document.createElement('b'), { textContent: t.dataset.fallback || '🔗' }));
  }, true);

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
  // Pictures come from IndexedDB first, so cards are drawn with them; then any left by deleted cards are let go.
  (async () => {
    await Pics.load();
    await Store.migrate();
    Board.showBoard();
    requestAnimationFrame(() => html.classList.add('ready'));
    Pics.prune(Store.usedPics());
  })();

  if ('serviceWorker' in navigator && !/^(localhost|127\.|\[::1\])/.test(location.hostname) || /[?&]sw\b/.test(location.search)) {
    navigator.serviceWorker?.register('sw.js').catch(() => { });
  }
})();
