import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readKeymap } from './keymap.mjs';
import { prepareProfile, buildFirmware, currentJob, bootloaders, flashFirmware } from './hardware.mjs';
import { randomBytes } from 'node:crypto';
const token = randomBytes(24).toString('hex');

const files = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };
for (const name of ['dropdown.js', 'studio.js', 'apply.js', 'update-plan.js', 'toast.js']) files['/' + name] = [name, 'text/javascript'];
const server = http.createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const origin = `http://${req.headers.host}`;
    if (!/^127\.0\.0\.1(?::\d+)?$|^localhost(?::\d+)?$/.test(req.headers.host || '') || (req.headers.origin && req.headers.origin !== origin)) { res.writeHead(403).end(); return; }
    const json = data => { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
    if (path === '/api/hardware' && req.method === 'GET') { json({ token, capabilities: { uf2Verification: true, rightFirmware: true }, devices: await bootloaders(), job: currentJob() }); return; }
    if (req.method === 'POST' && path.startsWith('/api/')) {
      if (req.headers['x-keyboard-token'] !== token || req.headers['content-type'] !== 'application/json') { res.writeHead(403).end(); return; }
      let body = ''; for await (const chunk of req) { body += chunk; if (body.length > 250000) throw Error('Profile is too large.'); }
      const payload = JSON.parse(body);
      if (path === '/api/profile/prepare') { const prepared = await prepareProfile(payload.profile); json({ layers: prepared.layers, fingerprint: prepared.fingerprint }); return; }
      if (path === '/api/firmware/build') { json(await buildFirmware(payload.profile, payload.target)); return; }
      if (path === '/api/firmware/flash') { json(await flashFirmware(payload.job, payload.device)); return; }
    }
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
    res.end(JSON.stringify({ error: error.message || 'Could not complete the request.' }));
  }
});
server.on('error', error => {
  console.error(`Could not start the keymap viewer: ${error.message}`);
  if (error.code === 'EADDRINUSE') console.error('Try another port: PORT=5174 npm run dev');
  process.exitCode = 1;
});
server.listen(Number(process.env.PORT || 5173), '127.0.0.1', () => console.log(`Keymap → http://localhost:${server.address().port}`));
