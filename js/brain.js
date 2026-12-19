/* The brain in the middle of every board: drawn here, its mood set by today's habits,
   and its eyes follow the pointer. */
(function () {
  'use strict';
  const COLORS = { pink: '#f58fa8', coral: '#ff9b7b', purple: '#bf9bff', mint: '#78dcb9', sky: '#86c5ff', sun: '#ffd264' };
  const INK = '#1d2433';

  const LEFT = 'M100 24 C82 6 52 12 47 34 C26 33 12 54 21 72 C6 85 9 110 28 118 C27 137 49 149 67 141 C77 152 95 151 100 143 Z';
  const FOLDS = 'M48 58 q15 -6 22 8 M28 94 q16 -9 27 3 M62 120 q6 -15 23 -13 M74 38 q11 9 6 22 M44 78 q8 6 4 16 M84 88 q-10 4 -12 16';

  function svg(b) {
    const fill = COLORS[b.color] || COLORS.pink;
    const lens = (x) => `<rect x="${x}" y="70" width="50" height="38" rx="14" class="lens"/>`;
    const eye = (cx) => `<g class="eye"><circle cx="${cx}" cy="89" r="10.5" fill="#fff"/><circle class="pupil" cx="${cx}" cy="89" r="5.5" fill="${INK}"/><circle class="glint" cx="${cx + 2}" cy="86.5" r="1.8" fill="#fff"/></g>`;
    const sleepy = (cx) => `<path class="shut" d="M${cx - 9} 90 q9 6 18 0" />`;
    return `<svg class="brain-svg" viewBox="0 0 200 165" aria-hidden="true">
      <defs><radialGradient id="shine" cx="35%" cy="25%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      <g class="lobes" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
        <path d="${LEFT}" fill="${fill}"/>
        <path d="${LEFT}" fill="${fill}" transform="translate(200 0) scale(-1 1)"/>
        <path d="${LEFT}" fill="url(#shine)" stroke="none"/>
        <g fill="none" stroke-width="4.5" opacity=".75"><path d="${FOLDS}"/><path d="${FOLDS}" transform="translate(200 0) scale(-1 1)"/></g>
      </g>
      <g class="face">
        <g class="cheeks"><ellipse cx="40" cy="120" rx="9" ry="5" fill="#ff5c86" opacity=".45"/><ellipse cx="160" cy="120" rx="9" ry="5" fill="#ff5c86" opacity=".45"/></g>
        ${b.glasses ? `<g class="glasses" stroke="${INK}" stroke-width="6" stroke-linejoin="round">${lens(43)}${lens(107)}<path d="M93 86 q7 -6 14 0" fill="none"/><path d="M43 82 l-18 -4 M157 82 l18 -4" fill="none"/></g>` : ''}
        <g class="eyes open">${eye(68)}${eye(132)}</g>
        <g class="eyes closed" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round">${sleepy(68)}${sleepy(132)}</g>
        <g fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round">
          <path class="mouth m0" d="M90 127 h20"/>
          <path class="mouth m1" d="M86 123 q14 11 28 0"/>
          <path class="mouth m2" d="M82 120 q18 20 36 0 z" fill="#c2344f"/>
        </g>
      </g>
    </svg>`;
  }

  // 0 sleepy · 1 some habits done · 2 all done · -1 no habits at all
  function mood(board) {
    const habits = board.nodes.filter(n => n.type === 'habit');
    if (!habits.length) return -1;
    const done = habits.filter(n => n.days?.[Store.day()]).length;
    return done === 0 ? 0 : done === habits.length ? 2 : 1;
  }

  // Pupils look toward the pointer, a few units at most.
  addEventListener('pointermove', e => {
    for (const p of document.querySelectorAll('.brain-svg .pupil, .brain-svg .glint')) {
      const r = p.ownerSVGElement.getBoundingClientRect();
      if (!r.width) continue;
      const cx = r.left + r.width / 2, cy = r.top + r.height * .55;
      const dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 300) * 4;
      p.setAttribute('transform', `translate(${(dx / d * k).toFixed(2)} ${(dy / d * k).toFixed(2)})`);
    }
  }, { passive: true });

  window.Brain = { svg, mood, COLORS };
})();
