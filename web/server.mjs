import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readKeymap } from './keymap.mjs';

const files = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };
const server = http.createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    if (path === '/api/keymap') {
      const data = await readKeymap();
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
      return;
    }
    if (!files[path]) { res.writeHead(404).end('Not found'); return; }
    const [file, type] = files[path];
    const body = await readFile(new URL(`public/${file}`, import.meta.url));
    res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch (error) {
    console.error(error);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Could not load the keymap. Check the server output and source files.' }));
  }
});
server.on('error', error => {
  console.error(`Could not start the keymap viewer: ${error.message}`);
  if (error.code === 'EADDRINUSE') console.error('Try another port: PORT=5174 npm run dev');
  process.exitCode = 1;
});
server.listen(Number(process.env.PORT || 5173), '127.0.0.1', () => console.log(`Keymap → http://localhost:${server.address().port}`));
