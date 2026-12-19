/* The canvas: an endless dotted board you pan and zoom, the brain in the middle, cards around it,
   groups behind them, curved wires between them, and the little bar of colours and actions over whatever is selected. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const stage = $('#stage'), world = $('#world'), wires = $('#wires'), layer = $('#nodes'), groupLayer = $('#groups'), selbar = $('#selbar');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const board = () => Store.board();
  const elOf = id => world.querySelector(`.node[data-id="${CSS.escape(id)}"]`);

  const PALETTE = { '': '', red: '#e5484d', orange: '#f2883b', yellow: '#e9c13b', green: '#3fb767', cyan: '#2fb8c8', blue: '#4a86f0', purple: '#9b6cf2', pink: '#e95ba8' };
  const col = c => PALETTE[c] ?? (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '');
  const EMOJI = '😊 😍 🥰 😎 🤩 🥳 😌 🤗 ☕ 🍵 🍫 🍕 🍰 🍉 📚 📖 ✍️ 🎨 🎧 🎵 🎮 🎬 📷 🏃 🚴 🏊 🧘 💪 🏋️ ⚽ 🌳 🌸 🌙 ☀️ 🌊 🏖️ ✈️ 🕌 🤲 📿 💧 🥗 😴 🛏️ 🧠 💡 🎯 ✅ 🔥 ⭐ ❤️ 💚 💙 💜 🐱 🐶 👨‍👩‍👧 🤝 💰 🏆 🎁 🛒 🏠 🚗 💻 📱 ⌚ 👟'.split(' ');
  const BRAIN_W = 230, BRAIN_H = 214;
  const IMG_RE = /^https?:\/\/\S+\.(png|jpe?g|gif|webp|avif|svg)(\?\S*)?$/i;

  let view = { x: 0, y: 0, k: 1 }, sel = null, editing = null;
  const statusOf = new Map(); // app id -> stat text, filled as they arrive

  /* ---------- selection helpers ----------
     sel is null, { kind: 'node', id }, { kind: 'edge', id } or { kind: 'multi', ids: [...] } (cards only). */
  const selIds = () => !sel ? [] : sel.kind === 'node' ? [sel.id] : sel.kind === 'multi' ? sel.ids : [];
  const isSel = id => selIds().includes(id);
  const one = () => sel?.kind === 'node' && sel.id !== 'brain' ? Store.find(sel.id) : null;
  function setSel(ids) {
    ids = [...new Set(ids)].filter(id => id === 'brain' || Store.find(id));
    sel = !ids.length ? null : ids.length === 1 ? { kind: 'node', id: ids[0] } : { kind: 'multi', ids: ids.filter(i => i !== 'brain') };
  }

  /* ---------- geometry ---------- */
  function rectOf(id) {
    if (id === 'brain') { const b = board().brain; return { x: b.x - BRAIN_W / 2, y: b.y - BRAIN_H / 2, w: BRAIN_W, h: BRAIN_H }; }
    const n = Store.find(id); return n && { x: n.x, y: n.y, w: n.w, h: n.h };
  }
  const center = r => [r.x + r.w / 2, r.y + r.h / 2];
  function anchor(r, side) {
    if (side === 'top') return [r.x + r.w / 2, r.y, 0, -1];
    if (side === 'bottom') return [r.x + r.w / 2, r.y + r.h, 0, 1];
    if (side === 'left') return [r.x, r.y + r.h / 2, -1, 0];
    return [r.x + r.w, r.y + r.h / 2, 1, 0];
  }
  function sides(a, b) {
    const [ax, ay] = center(a), [bx, by] = center(b), dx = bx - ax, dy = by - ay;
    if (Math.abs(dx) / (a.w + b.w) > Math.abs(dy) / (a.h + b.h)) return dx > 0 ? ['right', 'left'] : ['left', 'right'];
    return dy > 0 ? ['bottom', 'top'] : ['top', 'bottom'];
  }
  // A cubic from p to q leaving and entering along each side's normal; the arrow sits at q.
  function curve(p, q, arrow) {
    const tip = [q[0], q[1]], end = arrow ? [q[0] + q[2] * 11, q[1] + q[3] * 11] : tip;
    const d = Math.max(40, Math.hypot(end[0] - p[0], end[1] - p[1]) * .42);
    const c1 = [p[0] + p[2] * d, p[1] + p[3] * d], c2 = [end[0] + q[2] * d, end[1] + q[3] * d];
    const mid = [(p[0] + 3 * c1[0] + 3 * c2[0] + end[0]) / 8, (p[1] + 3 * c1[1] + 3 * c2[1] + end[1]) / 8];
    let head = '';
    if (arrow) { const nx = q[2], ny = q[3]; head = `M${tip[0]} ${tip[1]} L${end[0] - ny * 6.5} ${end[1] + nx * 6.5} L${end[0] + ny * 6.5} ${end[1] - nx * 6.5} Z`; }
    return { d: `M${p[0]} ${p[1]} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${end[0]} ${end[1]}`, head, mid };
  }
  const toWorld = (cx, cy) => { const r = stage.getBoundingClientRect(); return [(cx - r.left - view.x) / view.k, (cy - r.top - view.y) / view.k]; };
  const overlaps = (a, b, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  const inside = (r, g) => { const [cx, cy] = center(r); return cx > g.x && cx < g.x + g.w && cy > g.y && cy < g.y + g.h; };
  const encloses = (g, r) => r.x >= g.x && r.y >= g.y && r.x + r.w <= g.x + g.w && r.y + r.h <= g.y + g.h;
  const cards = () => board().nodes.filter(n => n.type !== 'group');
  const groups = () => board().nodes.filter(n => n.type === 'group');
  const allRects = () => [rectOf('brain'), ...board().nodes.map(n => rectOf(n.id))];
  const freeRects = () => [rectOf('brain'), ...cards().map(n => rectOf(n.id))]; // groups don't block placing a card

  // What moves with a group: the cards whose middle is in it, and the groups wholly inside it.
  function membersOf(g) {
    return board().nodes.filter(n => n.id !== g.id && (n.type === 'group' ? encloses(g, n) && n.w * n.h < g.w * g.h : inside(n, g))).map(n => n.id);
  }
  const groupOf = id => { const r = rectOf(id); return groups().filter(g => g.id !== id && inside(r, g)).sort((a, b) => a.w * a.h - b.w * b.h)[0] || null; };

  /* ---------- view ---------- */
  function applyView(save = true) {
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`;
    const g = 24 * view.k;
    stage.style.backgroundSize = `${g}px ${g}px`;
    stage.style.backgroundPosition = `${view.x}px ${view.y}px`;
    stage.classList.toggle('far', view.k < .45);
    if (save) { board().view = { ...view }; Store.save(); }
    placeSelbar();
  }
  function zoomAt(f, cx, cy) {
    const r = stage.getBoundingClientRect();
    if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    const k = Math.min(3, Math.max(.15, view.k * f)), px = cx - r.left, py = cy - r.top;
    view.x = px - (px - view.x) * (k / view.k); view.y = py - (py - view.y) * (k / view.k); view.k = k;
    applyView();
  }
  function centerOn(x, y, k = view.k) {
    const r = stage.getBoundingClientRect();
    view = { x: r.width / 2 - x * k, y: r.height / 2 - y * k, k };
    applyView();
  }
  function fit() {
    const rs = allRects();
    const x0 = Math.min(...rs.map(r => r.x)), y0 = Math.min(...rs.map(r => r.y));
    const x1 = Math.max(...rs.map(r => r.x + r.w)), y1 = Math.max(...rs.map(r => r.y + r.h));
    const s = stage.getBoundingClientRect();
    // Leave room for the rail (right), the title (top) and the dock (bottom).
    const W = s.width - 150, H = s.height - 150;
    const k = Math.min(1.1, Math.max(.15, Math.min(W / (x1 - x0 + 40), H / (y1 - y0 + 40))));
    view = { x: 40 + (W - (x1 - x0) * k) / 2 - x0 * k, y: 50 + (H - (y1 - y0) * k) / 2 - y0 * k, k };
    applyView();
  }

  /* ---------- rendering ---------- */
  const picSrc = n => n.pic ? Pics.url(n.pic) : n.src || '';
  const icon = (src, fallback) => src ? `<img src="${esc(src)}" alt="" draggable="false" data-fallback="${esc(fallback)}">` : `<b>${esc(fallback)}</b>`;
  function cardHTML(n) {
    const ph = t => ` data-ph="${esc(T(t))}"`;
    const pic = picSrc(n) ? `<img class="pic" src="${esc(picSrc(n))}" alt="" draggable="false">` : '';
    switch (n.type) {
      case 'note': return `${pic}<div class="note-body" dir="auto" data-edit="text"${ph('newNote')}>${esc(n.text)}</div>`;
      case 'habit': {
        const done = !!n.days?.[Store.day()], s = Store.streak(n);
        let week = '';
        for (let i = -6; i <= 0; i++) {
          const d = Store.day(i), wd = new Date(d + 'T12:00').toLocaleDateString(T.lang === 'ar' ? 'ar-EG' : 'en', { weekday: 'narrow' });
          week += `<button class="dot${n.days?.[d] ? ' on' : ''}${i === 0 ? ' now' : ''}" data-day="${d}" title="${d}">${esc(wd)}</button>`;
        }
        return `<div class="habit-head"><button class="emoji" data-emoji title="${esc(T('emoji'))}">${esc(n.emoji || '✅')}</button><div class="title" dir="auto" data-edit="title"${ph('newHabit')}>${esc(n.title)}</div></div>
          <div class="habit-row"><button class="check${done ? ' on' : ''}" data-act="check"><span>✓</span>${esc(T(done ? 'doneToday' : 'markDone'))}</button>
          <span class="streak" title="${esc(T('streak'))}">🔥 ${s.toLocaleString(T.lang === 'ar' ? 'ar-EG' : 'en')}</span></div>
          <div class="week">${week}</div>`;
      }
      case 'joy': return `${pic}<button class="joy-emoji" data-emoji title="${esc(T('emoji'))}">${esc(n.emoji || '😊')}</button><div class="joy-text" dir="auto" data-edit="text"${ph('newJoy')}>${esc(n.text)}</div>`;
      case 'image': {
        const tag = n.tag === 'need' ? `<span class="tag need">🛒 ${esc(T('need'))}</span>` : n.tag === 'joy' ? `<span class="tag joy">😊 ${esc(T('happy'))}</span>` : '';
        return `<div class="photo">${picSrc(n) ? `<img src="${esc(picSrc(n))}" alt="" draggable="false">` : '<span class="photo-empty">📷</span>'}${tag}</div>
          <div class="caption" dir="auto" data-edit="caption"${ph('caption')}>${esc(n.caption)}</div>`;
      }
      case 'link': {
        const host = Apps.host(n.url || '');
        return `<div class="link-badge">${esc((n.title || host || '?').trim().charAt(0).toUpperCase())}</div>
          <div class="link-text"><div class="title" dir="auto" data-edit="title"${ph('newLink')}>${esc(n.title)}</div>
          <a class="url" href="${esc(n.url)}" target="_blank" rel="noopener">${esc(host)} ↗</a></div>`;
      }
      case 'app': {
        const a = Apps.get(n.app); if (!a) return `<div class="title">?</div>`;
        return `<div class="app-top"><span class="app-icon">${icon(Apps.icon(a), a.emoji)}</span>
          <div class="app-name"><b dir="auto">${esc(T.pick(a.name))}</b><small dir="auto">${esc(T.pick(a.tag))}</small></div></div>
          <div class="app-foot"><span class="app-stat" data-stat="${esc(a.id)}">${esc(statusOf.get(a.id) || '')}</span>
          <a class="app-open" href="${esc(Apps.url(a))}" target="_blank" rel="noopener">${esc(T('open'))} ↗</a></div>`;
      }
      case 'group': return `<div class="group-label" dir="auto" data-edit="label"${ph('newGroup')}>${esc(n.label)}</div>`;
    }
    return '';
  }
  const HANDLES = '<i class="h" data-side="top"></i><i class="h" data-side="right"></i><i class="h" data-side="bottom"></i><i class="h" data-side="left"></i>';

  function nodeEl(n) {
    const el = document.createElement('div');
    el.className = `node ${n.type === 'group' ? 'group' : 'card'} type-${n.type}${picSrc(n) ? ' has-pic' : ''}`;
    el.dataset.id = n.id;
    const c = col(n.color);
    if (c) el.style.setProperty('--c', c); else el.classList.add('plain');
    place(el, n);
    el.innerHTML = cardHTML(n) + HANDLES + '<i class="resizer"></i>';
    return el;
  }
  function place(el, r) { el.style.left = r.x + 'px'; el.style.top = r.y + 'px'; el.style.width = r.w + 'px'; el.style.height = r.h + 'px'; }

  function brainEl() {
    const b = board().brain, m = Brain.mood(board());
    const el = document.createElement('div');
    el.className = `node brain-node mood${m}`; el.dataset.id = 'brain';
    place(el, rectOf('brain'));
    el.title = T(m === -1 ? 'moodNone' : 'mood' + m);
    el.innerHTML = `<div class="brain-art">${Brain.svg(b)}</div><div class="brain-name" dir="auto" data-edit="name" data-ph="${esc(T('brainDefault'))}">${esc(b.name)}</div>${HANDLES}`;
    return el;
  }

  function render() {
    if (editing) return; // don't pull the text out from under the cursor
    layer.textContent = ''; groupLayer.textContent = '';
    // Bigger groups first, so a group inside another sits on top of it.
    for (const g of groups().sort((a, b) => b.w * b.h - a.w * a.h)) groupLayer.append(nodeEl(g));
    layer.append(brainEl());
    for (const n of cards()) layer.append(nodeEl(n));
    renderWires();
    loadStats();
    if (sel?.kind === 'edge' && !board().edges.some(e => e.id === sel.id)) sel = null;
    else if (sel && sel.kind !== 'edge') setSel(selIds());
    markSel();
  }

  function renderWires() {
    let out = '';
    const labels = [];
    for (const e of board().edges) {
      const a = rectOf(e.from), b = rectOf(e.to); if (!a || !b) continue;
      const [sa, sb] = sides(a, b), p = anchor(a, sa), q = anchor(b, sb);
      const c = curve(p, q, true), color = col(e.color);
      const style = color ? ` style="--w:${color}"` : '';
      const fromBrain = e.from === 'brain' || e.to === 'brain';
      out += `<g class="wire${sel?.kind === 'edge' && sel.id === e.id ? ' sel' : ''}${fromBrain ? ' root' : ''}" data-edge="${e.id}"${style}>
        <path class="hit" d="${c.d}"/><path class="line" d="${c.d}"/><path class="head" d="${c.head}"/></g>`;
      if (e.label) labels.push(`<div class="edge-label" data-edge="${e.id}" dir="auto" style="left:${c.mid[0]}px;top:${c.mid[1]}px${color ? ';--w:' + color : ''}">${esc(e.label)}</div>`);
    }
    if (drag?.kind === 'connect' && drag.tmp) out += `<g class="wire temp"><path class="line" d="${drag.tmp}"/></g>`;
    wires.innerHTML = out;
    layer.querySelectorAll('.edge-label').forEach(l => l.remove());
    layer.insertAdjacentHTML('afterbegin', labels.join(''));
  }

  function loadStats() {
    for (const el of layer.querySelectorAll('[data-stat]')) {
      const id = el.dataset.stat;
      Apps.stat(id).then(s => {
        const txt = s ? T.pick(s) : '';
        statusOf.set(id, txt);
        layer.querySelectorAll(`[data-stat="${CSS.escape(id)}"]`).forEach(x => x.textContent = txt);
      });
    }
  }

  /* ---------- selection & its bar ---------- */
  function select(s) { finishEdit(); sel = s; markSel(); }
  function markSel() {
    world.querySelectorAll('.node.sel').forEach(el => el.classList.remove('sel'));
    wires.querySelectorAll('.wire.sel').forEach(el => el.classList.remove('sel'));
    for (const id of selIds()) elOf(id)?.classList.add('sel');
    if (sel?.kind === 'edge') wires.querySelector(`[data-edge="${sel.id}"]`)?.classList.add('sel');
    buildSelbar();
  }
  const btn = (act, icon, title, extra = '') => `<button data-sb="${act}" title="${esc(title)}" aria-label="${esc(title)}" ${extra}>${icon}</button>`;
  const ICON = {
    brain: '<svg viewBox="0 0 24 24"><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    pic: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    nopic: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M4 5l16 14"/></svg>',
    link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>',
    label: '<svg viewBox="0 0 24 24"><path d="M4 7V5h16v2M12 5v14M9 19h6"/></svg>',
    flip: '<svg viewBox="0 0 24 24"><path d="M7 7h13l-3-3M17 17H4l3 3"/></svg>',
    glasses: '<svg viewBox="0 0 24 24"><circle cx="7" cy="14" r="3.5"/><circle cx="17" cy="14" r="3.5"/><path d="M10.5 14h3M3.5 13l1-5M20.5 13l-1-5"/></svg>',
    open: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    group: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="3 3"/><rect x="7" y="8" width="5" height="5" rx="1"/><rect x="13" y="11" width="4" height="5" rx="1"/></svg>',
    ungroup: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="3 3"/><path d="M8 8l8 8M16 8l-8 8"/></svg>',
    select: '<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 2-2 6z"/></svg>'
  };
  function buildSelbar() {
    if (!sel) { selbar.hidden = true; return; }
    let h = '';
    const swatches = cur => Object.entries(PALETTE).map(([k, v]) => `<button class="sw${(cur || '') === k ? ' on' : ''}${k ? '' : ' none'}" data-color="${k}" style="--s:${v || 'transparent'}" title="${esc(k || '—')}"></button>`).join('') + '<span class="sep"></span>';
    if (sel.kind === 'node' && sel.id === 'brain') {
      const b = board().brain;
      h += Object.entries(Brain.COLORS).map(([k, v]) => `<button class="sw${b.color === k ? ' on' : ''}" data-brain-color="${k}" style="--s:${v}" title="${k}"></button>`).join('');
      h += '<span class="sep"></span>' + btn('glasses', ICON.glasses, T('glasses'), b.glasses ? 'class="on"' : '') + btn('rename', ICON.label, T('brainName'));
    } else if (sel.kind === 'multi') {
      h += `<span class="count-badge">${sel.ids.length}</span>` + swatches('');
      h += btn('group', ICON.group, T('groupThem')) + btn('tobrain', ICON.brain, T('toBrain')) + btn('dup', ICON.copy, T('duplicate')) + btn('del', ICON.trash, T('delete'), 'class="danger"');
    } else if (sel.kind === 'edge') {
      const e = board().edges.find(x => x.id === sel.id); if (!e) { selbar.hidden = true; return; }
      h += swatches(e.color) + btn('label', ICON.label, T('label')) + btn('flip', ICON.flip, T('flip')) + btn('del', ICON.trash, T('delete'), 'class="danger"');
    } else {
      const n = Store.find(sel.id); if (!n) { selbar.hidden = true; return; }
      h += swatches(n.color);
      if (n.type === 'group') {
        h += btn('rename', ICON.label, T('rename')) + btn('selectIn', ICON.select, T('selectInside'));
        if (!Store.connected('brain', n.id)) h += btn('tobrain', ICON.brain, T('toBrain'));
        h += btn('ungroup', ICON.ungroup, T('ungroup')) + btn('del', ICON.trash, T('deleteGroup'), 'class="danger"');
      } else {
        if (n.type === 'image') h += `<button data-sb="tag-need" class="txt${n.tag === 'need' ? ' on' : ''}" title="${esc(T('need'))}">🛒</button><button data-sb="tag-joy" class="txt${n.tag === 'joy' ? ' on' : ''}" title="${esc(T('happy'))}">😊</button>` + btn('pic', ICON.pic, T('changePicture'));
        if (n.type === 'joy' || n.type === 'note') h += btn('pic', ICON.pic, T('picture')) + (picSrc(n) ? btn('nopic', ICON.nopic, T('removePicture')) : '');
        if (n.type === 'link') h += btn('url', ICON.link, T('editUrl'));
        if (n.type === 'app') h += btn('open', ICON.open, T('open'));
        if (!Store.connected('brain', n.id)) h += btn('tobrain', ICON.brain, T('toBrain'));
        h += btn('group', ICON.group, T('groupThem')) + btn('dup', ICON.copy, T('duplicate')) + btn('del', ICON.trash, T('delete'), 'class="danger"');
      }
    }
    selbar.innerHTML = h; selbar.hidden = false;
    placeSelbar();
  }
  function selBox() {
    const rs = selIds().map(rectOf).filter(Boolean); if (!rs.length) return null;
    const x0 = Math.min(...rs.map(r => r.x)), y0 = Math.min(...rs.map(r => r.y)), x1 = Math.max(...rs.map(r => r.x + r.w)), y1 = Math.max(...rs.map(r => r.y + r.h));
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function placeSelbar() {
    if (!sel || selbar.hidden) return;
    let x, y;
    if (sel.kind === 'edge') {
      const line = wires.querySelector(`[data-edge="${sel.id}"] .line`); if (!line) return;
      const pt = line.getPointAtLength(line.getTotalLength() / 2);
      x = pt.x * view.k + view.x; y = pt.y * view.k + view.y - 30;
    } else {
      const r = selBox(); if (!r) return;
      x = (r.x + r.w / 2) * view.k + view.x; y = r.y * view.k + view.y - 14;
    }
    const s = stage.getBoundingClientRect(), w = selbar.offsetWidth;
    selbar.style.left = Math.max(8, Math.min(s.width - w - 8, x - w / 2)) + 'px';
    selbar.style.top = Math.max(8, y - selbar.offsetHeight) + 'px';
  }

  selbar.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !sel) return;
    const br = board().brain;
    if (b.dataset.brainColor) { br.color = b.dataset.brainColor; return done('brain'); }
    if (b.dataset.color != null) {
      const items = sel.kind === 'edge' ? [board().edges.find(x => x.id === sel.id)] : selIds().map(Store.find).filter(Boolean);
      for (const item of items) {
        item.color = b.dataset.color;
        // A card's colour carries to the wire that feeds it, unless that wire was given its own.
        if (sel.kind !== 'edge') board().edges.forEach(x => { if (x.to === item.id && (!x.color || x.color === x._auto)) { x.color = item.color; x._auto = item.color; } });
      }
      return done('color');
    }
    const item = sel.kind === 'edge' ? board().edges.find(x => x.id === sel.id) : one();
    switch (b.dataset.sb) {
      case 'glasses': br.glasses = !br.glasses; return done('brain');
      case 'rename': return startEdit(elOf(sel.id)?.querySelector('[data-edit]'));
      case 'del': return remove();
      case 'dup': return duplicate();
      case 'group': return groupSelection();
      case 'ungroup': Store.removeNode(item.id); sel = null; return done('ungroup');
      case 'selectIn': { const m = membersOf(item); if (m.length) { setSel(m); markSel(); } return; }
      case 'tobrain':
        for (const id of selIds()) if (!Store.connected('brain', id)) { const n = Store.find(id); board().edges.push(Store.edge('brain', id, { color: n.color, _auto: n.color })); }
        return done('connect');
      case 'open': return void window.open(Apps.url(Apps.get(item.app)), '_blank', 'noopener');
      case 'pic': return pickFiles(f => setPicture(item.id, f[0]));
      case 'nopic': delete item.pic; delete item.src; return done('pic');
      case 'tag-need': case 'tag-joy': { const t = b.dataset.sb.slice(4); item.tag = item.tag === t ? '' : t; return done('tag'); }
      case 'url': { const u = await UI.ask(T('urlPrompt'), item.url); if (u != null) { item.url = fixUrl(u); done('url'); } return; }
      case 'label': { const l = await UI.ask(T('label'), item.label); if (l != null) { item.label = l.trim(); done('label'); } return; }
      case 'flip': [item.from, item.to] = [item.to, item.from]; return done('flip');
    }
  });
  function done(why) { Store.commit(why); }

  // Deletes what is selected. A group goes with everything inside it (Ungroup keeps the cards).
  function remove() {
    if (!sel) return;
    if (sel.kind === 'edge') board().edges = board().edges.filter(e => e.id !== sel.id);
    else {
      const ids = new Set(selIds().filter(id => id !== 'brain'));
      for (const id of [...ids]) { const n = Store.find(id); if (n?.type === 'group') membersOf(n).forEach(m => ids.add(m)); }
      if (!ids.size) return;
      ids.forEach(id => Store.removeNode(id));
    }
    sel = null; done('delete');
  }
  function duplicate() {
    const ids = selIds().filter(id => id !== 'brain'); if (!ids.length) return;
    const map = {}, made = [];
    for (const id of ids) {
      const c = JSON.parse(JSON.stringify(Store.find(id))); map[id] = c.id = Store.uid(); c.x += 30; c.y += 30;
      board().nodes.push(c); made.push(c.id);
    }
    // Wires among the copies come along too.
    for (const e of [...board().edges]) if (map[e.from] && map[e.to]) board().edges.push(Object.assign({}, e, { id: Store.uid(), from: map[e.from], to: map[e.to] }));
    setSel(made); done('add');
  }
  function groupSelection() {
    const ids = selIds().filter(id => id !== 'brain'); const r = selBox(); if (!r || !ids.length) return;
    const g = Store.node('group', { label: '', x: r.x - 30, y: r.y - 62, w: r.w + 60, h: r.h + 92 });
    board().nodes.unshift(g);
    sel = { kind: 'node', id: g.id };
    done('group');
    setTimeout(() => startEdit(elOf(g.id)?.querySelector('[data-edit]')), 30);
  }

  /* ---------- adding ---------- */
  const fixUrl = u => { u = (u || '').trim(); return u && !/^[a-z][a-z0-9+.-]*:/i.test(u) ? 'https://' + u : u; };
  function freeSpot(parentId, w, h) {
    const rs = freeRects();
    const p = parentId ? rectOf(parentId) : null;
    let pc;
    if (p) pc = center(p);
    else { const s = stage.getBoundingClientRect(); pc = toWorld(s.left + s.width / 2, s.top + s.height / 2); }
    // Children grow outward: away from the brain, or all round it.
    const bc = center(rectOf('brain'));
    const base = p && parentId !== 'brain' ? Math.atan2(pc[1] - bc[1], pc[0] - bc[0]) : -Math.PI / 2;
    const far = Math.max(w, h) / 2;
    const tries = parentId === 'brain' ? [340, 460, 580, 720, 880] : p ? [300, 420, 540, 680] : [0, 180, 320, 460, 620];
    for (const r0 of tries) {
      const r = r0 ? r0 + far - 120 : 0, steps = r ? 16 : 1;
      for (let i = 0; i < steps; i++) {
        const a = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI * 2 / steps);
        const c = { x: pc[0] + Math.cos(a) * r - w / 2, y: pc[1] + Math.sin(a) * r - h / 2, w, h };
        if (!rs.some(x => overlaps(c, x, 26))) return c;
      }
    }
    return { x: pc[0] + 60 - w / 2, y: pc[1] + 60 - h / 2 };
  }
  // A place inside a group; the group grows downward when it is full.
  function spotIn(g, w, h) {
    const rs = cards().map(n => rectOf(n.id)).filter(r => inside(r, g));
    for (let y = g.y + 56; y + h <= g.y + g.h - 16; y += 24)
      for (let x = g.x + 20; x + w <= g.x + g.w - 20; x += 24) {
        const c = { x, y, w, h }; if (!rs.some(r => overlaps(c, r, 16))) return c;
      }
    const bottom = Math.max(g.y + 56, ...rs.map(r => r.y + r.h + 20));
    g.h = Math.max(g.h, bottom - g.y + h + 24); g.w = Math.max(g.w, w + 40);
    return { x: g.x + 20, y: bottom, w, h };
  }
  // Adds a card. It goes inside the selected group, hangs off the selected card, or else off the brain (notes float free).
  function add(type, data = {}, opt = {}) {
    finishEdit();
    const n = Store.node(type, data);
    const s1 = one(), inGroup = opt.parent === undefined && !opt.at && s1?.type === 'group' ? s1 : null;
    let parent = inGroup ? null : opt.parent !== undefined ? opt.parent : s1 ? s1.id : type === 'note' || type === 'group' ? null : 'brain';
    if (opt.at) { n.x = Math.round(opt.at[0] - n.w / 2); n.y = Math.round(opt.at[1] - n.h / 2); }
    else { const s = inGroup ? spotIn(inGroup, n.w, n.h) : freeSpot(parent, n.w, n.h); n.x = Math.round(s.x); n.y = Math.round(s.y); }
    if (type === 'group') board().nodes.unshift(n); else board().nodes.push(n);
    if (parent) board().edges.push(Store.edge(parent, n.id, { color: n.color, _auto: n.color }));
    sel = { kind: 'node', id: n.id };
    done('add');
    ensureVisible(n);
    if (opt.edit) setTimeout(() => startEdit(elOf(n.id)?.querySelector('[data-edit]')), 30);
    return n;
  }
  function ensureVisible(r) {
    const s = stage.getBoundingClientRect();
    const x = r.x * view.k + view.x, y = r.y * view.k + view.y;
    if (x < 0 || y < 60 || x + r.w * view.k > s.width || y + r.h * view.k > s.height - 90) tween(null, [r.x + r.w / 2, r.y + r.h / 2]);
  }

  /* ---------- pictures ---------- */
  function pickFiles(cb, multiple = false) {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple });
    i.onchange = () => i.files.length && cb([...i.files]); i.click();
  }
  const imgSize = ratio => { const w = 240; return [w, Math.round(Math.min(420, Math.max(110, w * ratio))) + 42]; };
  async function setPicture(id, file) {
    const n = Store.find(id); if (!n || !file) return;
    try {
      const { id: pic, ratio } = await Pics.add(file);
      n.pic = pic; delete n.src;
      if (n.type === 'image') [n.w, n.h] = imgSize(ratio).map((v, i) => i ? Math.round(v * n.w / 240) : n.w);
      else if (n.h < n.w * ratio * .7 + 60) n.h = Math.round(Math.min(420, n.w * ratio * .8 + 60));
      done('pic');
    } catch { UI.toast(T('notPicture')); }
  }
  // Picture cards from files (or web addresses). Several at once are laid out in a grid and put in a group.
  async function addPictures(list, opt = {}) {
    finishEdit();
    const items = [];
    for (const f of list) {
      try {
        if (typeof f === 'string') items.push({ src: f, ratio: await Pics.ratioOf(f) });
        else { const { id, ratio } = await Pics.add(f); items.push({ pic: id, ratio }); }
      } catch { }
    }
    if (!items.length) return UI.toast(T('notPicture'));
    if (items.length === 1) {
      const [w, h] = imgSize(items[0].ratio);
      return add('image', { pic: items[0].pic, src: items[0].src, caption: '', tag: opt.tag || '', w, h }, opt);
    }
    const cols = Math.min(4, Math.ceil(Math.sqrt(items.length))), gap = 24, made = [];
    const sizes = items.map(it => imgSize(it.ratio)), rows = [];
    for (let i = 0; i < items.length; i += cols) rows.push(Math.max(...sizes.slice(i, i + cols).map(s => s[1])));
    const W = cols * 240 + (cols - 1) * gap + 60, H = rows.reduce((a, b) => a + b, 0) + (rows.length - 1) * gap + 92;
    const s1 = one(), host = opt.at ? null : s1?.type === 'group' ? s1 : null;
    let g = null, ox, oy;
    if (host) { const sp = spotIn(host, W - 60, H - 92); ox = sp.x; oy = sp.y; }
    else {
      const sp = opt.at ? { x: opt.at[0] - W / 2, y: opt.at[1] - H / 2 } : freeSpot(s1 ? s1.id : 'brain', W, H);
      g = Store.node('group', { label: T('pictures'), x: Math.round(sp.x), y: Math.round(sp.y), w: W, h: H, color: opt.tag === 'need' ? 'blue' : opt.tag === 'joy' ? 'yellow' : '' });
      board().nodes.unshift(g); ox = g.x + 30; oy = g.y + 62;
      const parent = opt.parent !== undefined ? opt.parent : s1 ? s1.id : 'brain';
      if (parent) board().edges.push(Store.edge(parent, g.id, { color: g.color, _auto: g.color }));
    }
    let y = oy;
    rows.forEach((rh, r) => {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c; if (i >= items.length) break;
        const n = Store.node('image', { pic: items[i].pic, src: items[i].src, caption: '', tag: opt.tag || '', w: sizes[i][0], h: sizes[i][1], x: Math.round(ox + c * (240 + gap)), y: Math.round(y) });
        board().nodes.push(n); made.push(n.id);
      }
      y += rh + gap;
    });
    sel = g ? { kind: 'node', id: g.id } : null; if (!g) setSel(made);
    done('add');
    if (g) ensureVisible(g);
  }

  /* ---------- editing text in place ---------- */
  let editEnd = null;
  // Ends the edit now, whether or not the browser sends a blur (it doesn't when the page has no focus).
  function finishEdit() { if (editEnd) editEnd(); }
  function startEdit(el) {
    if (!el) return;
    finishEdit();
    const node = el.closest('.node'); const id = node.dataset.id;
    editing = el;
    try { el.contentEditable = 'plaintext-only'; } catch { }
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    node.classList.add('editing');
    el.focus();
    const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    const field = el.dataset.edit, multi = field === 'text';
    const key = e => {
      if (e.key === 'Escape' || (e.key === 'Enter' && (!multi || e.ctrlKey || e.metaKey))) { e.preventDefault(); end(); }
      e.stopPropagation();
    };
    const end = () => {
      if (editEnd !== end) return;
      editEnd = null; editing = null;
      el.removeEventListener('keydown', key); el.removeEventListener('blur', end);
      el.contentEditable = 'false'; node.classList.remove('editing');
      if (document.activeElement === el) el.blur();
      const v = el.innerText.replace(/\n$/, '').trim();
      if (id === 'brain') board().brain.name = v; else { const n = Store.find(id); if (n) n[field] = v; }
      done('edit');
    };
    editEnd = end;
    el.addEventListener('keydown', key);
    el.addEventListener('blur', end);
  }

  function pickEmoji(anchorEl, cb) {
    const pop = $('#emoji-pop');
    pop.innerHTML = `<input type="text" maxlength="8" placeholder="${esc(T('emoji'))}">` + EMOJI.map(e => `<button>${e}</button>`).join('');
    const r = anchorEl.getBoundingClientRect();
    pop.hidden = false;
    pop.style.left = Math.min(innerWidth - pop.offsetWidth - 8, Math.max(8, r.left)) + 'px';
    pop.style.top = Math.min(innerHeight - pop.offsetHeight - 8, r.bottom + 6) + 'px';
    const close = () => { pop.hidden = true; removeEventListener('pointerdown', out, true); };
    const out = e => { if (!pop.contains(e.target)) close(); };
    addEventListener('pointerdown', out, true);
    pop.onclick = e => { if (e.target.tagName === 'BUTTON') { cb(e.target.textContent); close(); } };
    const inp = pop.querySelector('input');
    inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) { cb(inp.value.trim()); close(); } if (e.key === 'Escape') close(); };
  }

  /* ---------- pointer: pan, drag, select box, connect, resize, pinch ---------- */
  let drag = null;
  const pointers = new Map();
  const marquee = $('#marquee');

  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.floatbar, .topbar')) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { // pinch
      const [a, b] = [...pointers.values()];
      drag = { kind: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]) };
      return;
    }
    if (e.button !== 0 && e.pointerType === 'mouse') { if (e.button === 1) startPan(e); return; }
    const t = e.target;
    if (t.closest('[contenteditable="true"],[contenteditable="plaintext-only"]')) return;
    let nodeEl = t.closest('.node');
    const extend = e.shiftKey || e.ctrlKey || e.metaKey;
    if (t.classList.contains('h')) return startConnect(e, nodeEl.dataset.id, t.dataset.side);
    if (t.classList.contains('resizer')) return startResize(e, nodeEl.dataset.id);
    const wire = t.closest('[data-edge]');
    if (wire && !nodeEl) { select({ kind: 'edge', id: wire.dataset.edge }); renderWires(); markSel(); return; }
    // Shift / Ctrl + drag on the board or a group's empty space draws a box to select with.
    if (extend && (!nodeEl || (nodeEl.classList.contains('group') && !t.closest('[data-edit]')))) return startBox(e);
    if (nodeEl) {
      const id = nodeEl.dataset.id;
      if (extend && id !== "brain") { finishEdit(); setSel(isSel(id) ? selIds().filter(x => x !== id) : [...selIds(), id]); markSel(); return; }
      if (!isSel(id)) select({ kind: 'node', id });
      else finishEdit();
      if (t.closest('button, a')) return; // clicks of their own
      // What moves: the selection, and whatever sits inside any group in it.
      const ids = new Set(selIds());
      for (const x of [...ids]) { const n = Store.find(x); if (n?.type === 'group') membersOf(n).forEach(m => ids.add(m)); }
      const start = [...ids].map(x => { const r = rectOf(x); return { id: x, ox: r.x, oy: r.y }; });
      drag = { kind: 'move', start, sx: e.clientX, sy: e.clientY, moved: false };
      stage.setPointerCapture(e.pointerId);
      return;
    }
    finishEdit();
    if (sel) select(null), renderWires();
    startPan(e);
  });
  function startPan(e) { drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }; stage.classList.add('panning'); stage.setPointerCapture(e.pointerId); }
  function startBox(e) {
    finishEdit();
    const s = stage.getBoundingClientRect();
    drag = { kind: 'box', sx: e.clientX, sy: e.clientY, x0: e.clientX - s.left, y0: e.clientY - s.top, keep: selIds() };
    marquee.hidden = false; Object.assign(marquee.style, { left: drag.x0 + 'px', top: drag.y0 + 'px', width: '0px', height: '0px' });
    stage.setPointerCapture(e.pointerId);
  }
  function startConnect(e, id, side) {
    e.stopPropagation(); finishEdit();
    drag = { kind: 'connect', id, side };
    stage.setPointerCapture(e.pointerId); stage.classList.add('connecting');
  }
  function startResize(e, id) {
    const n = Store.find(id); if (!n) return;
    finishEdit();
    drag = { kind: 'resize', id, sx: e.clientX, sy: e.clientY, w: n.w, h: n.h };
    stage.setPointerCapture(e.pointerId);
  }

  stage.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (!drag) return;
    if (drag.kind === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      view.x += (e.clientX - prev[0]) / 2; view.y += (e.clientY - prev[1]) / 2;
      zoomAt(d / drag.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); drag.d = d;
      return;
    }
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (drag.kind === 'pan') { view.x = drag.vx + dx; view.y = drag.vy + dy; applyView(false); }
    else if (drag.kind === 'box') {
      Object.assign(marquee.style, { left: Math.min(drag.x0, drag.x0 + dx) + 'px', top: Math.min(drag.y0, drag.y0 + dy) + 'px', width: Math.abs(dx) + 'px', height: Math.abs(dy) + 'px' });
    } else if (drag.kind === 'move') {
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true; selbar.hidden = true;
      for (const s of drag.start) {
        const x = Math.round(s.ox + dx / view.k), y = Math.round(s.oy + dy / view.k);
        if (s.id === 'brain') { const b = board().brain; b.x = x + BRAIN_W / 2; b.y = y + BRAIN_H / 2; }
        else { const n = Store.find(s.id); if (!n) continue; n.x = x; n.y = y; }
        const el = elOf(s.id); if (el) { el.style.left = x + 'px'; el.style.top = y + 'px'; }
      }
      renderWires();
    } else if (drag.kind === 'resize') {
      const n = Store.find(drag.id), el = elOf(drag.id);
      n.w = Math.max(n.type === 'group' ? 200 : 150, Math.round(drag.w + dx / view.k)); n.h = Math.max(70, Math.round(drag.h + dy / view.k));
      if (el) { el.style.width = n.w + 'px'; el.style.height = n.h + 'px'; }
      renderWires(); placeSelbar();
    } else if (drag.kind === 'connect') {
      const p = anchor(rectOf(drag.id), drag.side), [wx, wy] = toWorld(e.clientX, e.clientY);
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('.node');
      world.querySelectorAll('.drop').forEach(x => x.classList.remove('drop'));
      if (over && over.dataset.id !== drag.id) {
        over.classList.add('drop');
        const r = rectOf(over.dataset.id), q = anchor(r, sides(rectOf(drag.id), r)[1]);
        drag.tmp = curve(p, q, false).d;
      } else drag.tmp = curve(p, [wx, wy, -p[2], -p[3]], false).d;
      renderWires();
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (!drag) return;
    const d = drag;
    if (d.kind === 'pinch') { if (pointers.size < 2) { drag = null; board().view = { ...view }; Store.save(); } return; }
    drag = null;
    stage.classList.remove('panning', 'connecting');
    if (d.kind === 'pan') applyView();
    else if (d.kind === 'box') {
      marquee.hidden = true;
      const a = toWorld(d.sx, d.sy), b = toWorld(e.clientX, e.clientY);
      const box = { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) };
      const hit = board().nodes.filter(n => n.type === 'group' ? encloses(box, n) : overlaps(box, n)).map(n => n.id);
      setSel([...d.keep.filter(id => id !== 'brain'), ...hit]); markSel(); renderWires();
    }
    else if (d.kind === 'move') { if (d.moved) done('move'); else buildSelbar(); }
    else if (d.kind === 'resize') done('resize');
    else if (d.kind === 'connect') {
      world.querySelectorAll('.drop').forEach(x => x.classList.remove('drop'));
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('.node');
      if (over && over.dataset.id !== d.id) {
        if (!Store.connected(d.id, over.dataset.id)) {
          const to = Store.find(over.dataset.id);
          board().edges.push(Store.edge(d.id, over.dataset.id, { color: to?.color || '' }));
          done('connect');
        } else renderWires();
      } else if (d.tmp && e.type === 'pointerup') {
        const [wx, wy] = toWorld(e.clientX, e.clientY);
        const p = anchor(rectOf(d.id), d.side);
        if (Math.hypot(wx - p[0], wy - p[1]) > 30) add('note', {}, { parent: d.id, at: [wx + p[2] * 120, wy + p[3] * 75], edit: true });
        else renderWires();
      } else renderWires();
    }
  }
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);

  stage.addEventListener('wheel', e => {
    if (e.target.closest('.floatbar')) return;
    const ed = e.target.closest('.note-body');
    if (ed && ed.scrollHeight > ed.clientHeight && !e.ctrlKey) return; // let a long note scroll
    e.preventDefault();
    const m = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * m * .01), e.clientX, e.clientY);
    else { view.x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * m; view.y -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * m; applyView(); }
  }, { passive: false });

  stage.addEventListener('dblclick', e => {
    if (e.target.closest('.floatbar, .topbar')) return;
    const ed = e.target.closest('[data-edit]');
    if (ed) return startEdit(ed);
    const w = e.target.closest('[data-edge]');
    if (w && !e.target.closest('.node')) {
      const ed2 = board().edges.find(x => x.id === w.dataset.edge);
      return UI.ask(T('label'), ed2.label).then(l => { if (l != null) { ed2.label = l.trim(); done('label'); } });
    }
    if (e.target.closest('.node:not(.group), button, a')) return;
    // On the board, or inside a group: a new note right there.
    sel = null;
    add('note', {}, { parent: null, at: toWorld(e.clientX, e.clientY), edit: true });
  });

  stage.addEventListener('click', e => {
    const node = e.target.closest('.node'); if (!node) return;
    const n = Store.find(node.dataset.id);
    const day = e.target.closest('[data-day]'), check = e.target.closest('[data-act="check"]'), emo = e.target.closest('[data-emoji]');
    if (n && (day || check)) {
      const d = day ? day.dataset.day : Store.day();
      n.days = n.days || {};
      if (n.days[d]) delete n.days[d]; else n.days[d] = true;
      if (!day && n.days[d]) UI.cheer(node);
      return done('habit');
    }
    if (n && emo) pickEmoji(emo, v => { n.emoji = v; done('emoji'); });
  });

  /* ---------- drop & paste ---------- */
  stage.addEventListener('dragover', e => { if ([...e.dataTransfer.types].some(t => t === 'Files' || t === 'text/uri-list')) e.preventDefault(); });
  stage.addEventListener('drop', e => {
    const files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/'));
    const url = (e.dataTransfer.getData('text/uri-list') || '').split('\n').find(u => /^https?:/.test(u));
    if (!files.length && !url) return;
    e.preventDefault();
    const node = e.target.closest('.node'), n = node && Store.find(node.dataset.id), at = toWorld(e.clientX, e.clientY);
    if (files.length === 1 && n && ['joy', 'note', 'image'].includes(n.type)) return setPicture(n.id, files[0]);
    if (files.length) return addPictures(files, { at, parent: n && n.type !== 'group' ? n.id : null });
    if (IMG_RE.test(url)) return addPictures([url], { at, parent: null });
    add('link', { url, title: '', color: 'blue' }, { at, parent: null });
  });
  addEventListener('paste', e => {
    if (editing || e.target.closest?.('input, textarea, [contenteditable="true"], [contenteditable="plaintext-only"], dialog')) return;
    const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
    const n = one();
    if (files.length) {
      e.preventDefault();
      if (files.length === 1 && n && ['joy', 'note', 'image'].includes(n.type)) return setPicture(n.id, files[0]);
      return addPictures(files);
    }
    const text = (e.clipboardData?.getData('text') || '').trim(); if (!text) return;
    e.preventDefault();
    if (IMG_RE.test(text)) addPictures([text]);
    else if (/^https?:\/\/\S+$/i.test(text)) add('link', { url: text, title: '', color: 'blue' }, { edit: true });
    else add('note', { text });
  });

  /* ---------- keys ---------- */
  addEventListener('keydown', e => {
    if (editing || e.target.closest('input, textarea, select, dialog, [contenteditable="true"]')) return;
    // A focused button or link in the side panel keeps its own keys.
    if (e.target.closest('button, a') && (e.key === 'Enter' || e.key === ' ' || e.key === 'Delete' || e.key === 'Backspace')) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? Store.redo() : Store.undo(); }
    else if (mod && k === 'y') { e.preventDefault(); Store.redo(); }
    else if (mod && k === 'd') { e.preventDefault(); duplicate(); }
    else if (mod && k === 'a') { e.preventDefault(); setSel(board().nodes.map(n => n.id)); markSel(); }
    else if (mod && k === 'g') { e.preventDefault(); groupSelection(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); remove(); }
    else if (e.key === 'Escape') select(null), renderWires();
    else if (e.key === 'Enter' && sel?.kind === 'node') { e.preventDefault(); startEdit(elOf(sel.id)?.querySelector('[data-edit]')); }
    else if (!mod && k === 'f') fit();
    else if (!mod && (e.key === '+' || e.key === '=')) zoomAt(1.2);
    else if (!mod && e.key === '-') zoomAt(1 / 1.2);
  });

  /* ---------- arranging ---------- */
  // A tree from the brain outward: its cards in a ring, theirs in fans beyond them.
  // A group moves as one piece with everything in it; cards inside groups stay where they are in it.
  function arrange() {
    finishEdit();
    const b = board(), seen = new Set(['brain']), target = {}, members = {};
    for (const g of groups()) members[g.id] = membersOf(g);
    const held = new Set(Object.values(members).flat());
    const kids = id => {
      const out = [];
      for (const e of b.edges) {
        const o = e.from === id ? e.to : e.to === id ? e.from : null;
        if (o && !seen.has(o) && !held.has(o)) { seen.add(o); out.push(o); }
      }
      return out;
    };
    const bc = [b.brain.x, b.brain.y];
    const angleOf = id => { const c = center(rectOf(id)); return Math.atan2(c[1] - bc[1], c[0] - bc[0]); };
    const ring = kids('brain').sort((x, y) => angleOf(x) - angleOf(y));
    if (!ring.length) return;
    const size = id => { const n = Store.find(id); return Math.max(n.w, n.h); };
    const R = Math.max(360, ring.reduce((a, id) => a + size(id) + 40, 0) / (2 * Math.PI));
    const step = Math.PI * 2 / ring.length, start = ring.length > 1 ? angleOf(ring[0]) : -Math.PI / 2;
    const lay = (id, a, sector, r, depth) => {
      const n = Store.find(id), extra = Math.max(0, size(id) - 240) / 2;
      target[id] = [Math.round(bc[0] + Math.cos(a) * (r + extra) * 1.25 - n.w / 2), Math.round(bc[1] + Math.sin(a) * (r + extra) - n.h / 2)];
      if (members[id]) for (const m of members[id]) { const mn = Store.find(m); target[m] = [mn.x + target[id][0] - n.x, mn.y + target[id][1] - n.y]; }
      const ch = kids(id).sort((x, y) => angleOf(x) - angleOf(y)); if (!ch.length) return;
      const sub = Math.min(sector, Math.PI / 1.6 / Math.max(1, depth)) / ch.length;
      ch.forEach((c, i) => lay(c, a + (i - (ch.length - 1) / 2) * sub, sub, r + extra + 290, depth + 1));
    };
    ring.forEach((id, i) => lay(id, start + i * step, step, R, 1));
    tween(target);
  }

  // Slides cards (target: id -> [x, y]) and/or the view centre to new places.
  let anim = 0;
  function tween(target, focus) {
    cancelAnimationFrame(anim);
    const from = {}, t0 = performance.now(), D = 480;
    if (target) for (const id in target) { const n = Store.find(id); if (n) from[id] = [n.x, n.y]; }
    const v0 = { ...view }, s = stage.getBoundingClientRect();
    const v1 = focus ? { x: s.width / 2 - focus[0] * view.k, y: s.height / 2 - focus[1] * view.k } : null;
    const ease = t => 1 - Math.pow(1 - t, 3);
    const step = now => {
      const t = Math.min(1, (now - t0) / D), k = ease(t);
      for (const id in from) {
        const n = Store.find(id); if (!n) continue;
        n.x = Math.round(from[id][0] + (target[id][0] - from[id][0]) * k);
        n.y = Math.round(from[id][1] + (target[id][1] - from[id][1]) * k);
        const el = elOf(id); if (el) { el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; }
      }
      if (v1) { view.x = v0.x + (v1.x - v0.x) * k; view.y = v0.y + (v1.y - v0.y) * k; applyView(false); }
      renderWires(); placeSelbar();
      if (t < 1) anim = requestAnimationFrame(step);
      else { if (target) done('arrange'); if (v1) applyView(); }
    };
    anim = requestAnimationFrame(step);
  }

  /* ---------- wiring up ---------- */
  function showBoard() {
    finishEdit();
    sel = null;
    const v = board().view;
    if (v) { view = { ...v }; applyView(false); }
    render();
    if (!v) board().nodes.length ? fit() : centerOn(board().brain.x, board().brain.y + 20, innerWidth < 700 ? .7 : 1);
  }
  Store.on(why => {
    if (why === 'board') showBoard();
    else if (why !== 'settings' && why !== 'boards' && why !== 'full') render();
  });
  new ResizeObserver(() => placeSelbar()).observe(stage);

  window.Board = {
    render, showBoard, add, addPictures, pickFiles, fit, arrange, select, finishEdit, groupSelection,
    hasSelection: () => selIds().some(id => id !== 'brain'),
    zoom: f => zoomAt(f),
    home: () => { const b = board().brain; tween(null, [b.x, b.y + 20]); },
    refreshStats: () => { Apps.refresh(); statusOf.clear(); render(); },
    PALETTE
  };
})();
