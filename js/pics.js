/* Pictures live in IndexedDB ('brain-pictures'), not in localStorage, which holds only a few MB.
   A card keeps just the picture's id (node.pic). All of them are read once at start, so drawing stays instant. */
(function () {
  'use strict';
  const urls = new Map();
  let db = null;
  const open = () => db ? Promise.resolve(db) : new Promise((ok, no) => {
    const r = indexedDB.open('brain-pictures', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pics');
    r.onsuccess = () => { db = r.result; ok(db); };
    r.onerror = () => no(r.error);
  });
  const run = (mode, fn) => open().then(d => new Promise((ok, no) => {
    const t = d.transaction('pics', mode), req = fn(t.objectStore('pics'));
    t.oncomplete = () => ok(req && req.result);
    t.onerror = t.onabort = () => no(t.error);
  }));
  const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const remember = (id, blob) => { if (urls.has(id)) URL.revokeObjectURL(urls.get(id)); urls.set(id, URL.createObjectURL(blob)); };

  // Encode at most `max` px on the long side; WebP where the browser can write it (small, keeps transparency).
  let webp = null;
  function encode(canvas, hasAlpha) {
    if (webp === null) webp = document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp');
    const type = webp ? 'image/webp' : hasAlpha ? 'image/png' : 'image/jpeg';
    return new Promise(ok => canvas.toBlob(ok, type, .85));
  }
  function shrink(file, max = 1100) {
    return new Promise((ok, no) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = async () => {
        const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok({ blob: await encode(c, !/jpe?g/i.test(file.type)), ratio: c.height / c.width });
      };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error('not an image')); };
      img.src = url;
    });
  }
  const toDataURL = blob => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });

  window.Pics = {
    url: id => urls.get(id) || '',
    has: id => urls.has(id),
    async load() {
      try {
        await run('readonly', s => {
          const req = s.openCursor();
          req.onsuccess = () => { const c = req.result; if (c) { remember(c.key, c.value); c.continue(); } };
          return null;
        });
      } catch { /* private mode or no IndexedDB: pictures just won't keep */ }
    },
    // A file (or blob) in, { id, ratio } out.
    async add(file, max) {
      const { blob, ratio } = await shrink(file, max), id = uid();
      remember(id, blob);
      try { await run('readwrite', s => s.put(blob, id)); } catch { }
      return { id, ratio };
    },
    async fromDataURL(dataURL, id = uid()) {
      const blob = await (await fetch(dataURL)).blob();
      remember(id, blob);
      try { await run('readwrite', s => s.put(blob, id)); } catch { }
      return id;
    },
    async dataURL(id) {
      try { const b = await run('readonly', s => s.get(id)); return b ? await toDataURL(b) : ''; } catch { return ''; }
    },
    // Forget pictures no board uses any more.
    async prune(used) {
      for (const id of [...urls.keys()]) if (!used.has(id)) {
        URL.revokeObjectURL(urls.get(id)); urls.delete(id);
        try { await run('readwrite', s => s.delete(id)); } catch { }
      }
    },
    ratioOf: url => new Promise(ok => { const i = new Image(); i.onload = () => ok(i.height / i.width || 1); i.onerror = () => ok(1); i.src = url; })
  };
})();
