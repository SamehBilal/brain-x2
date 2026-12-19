// Serves the folder that holds this repo and its sister repos, so /brain-x2/ links to /books/, /figures/… as on GitHub Pages.
//   node tools/serve.js        → http://localhost:5190/brain-x2/
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..'), PORT = +process.env.PORT || 5190;
// Only this app and the apps it links to are served, nothing else in that folder.
const SERVED = ['brain-x2', 'books', 'figures', 'music', 'debts', 'book-list', 'my-anime-list', 'top-100'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') { res.writeHead(302, { Location: '/brain-x2/' }); return res.end(); }
  let file = path.join(ROOT, p);
  const top = p.split('/')[1];
  if (!file.startsWith(ROOT) || !SERVED.includes(top) || /\/\./.test(p)) { res.writeHead(403); return res.end(); }
  if (p.endsWith('/')) file = path.join(file, 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`Brain: http://localhost:${PORT}/brain-x2/`));
