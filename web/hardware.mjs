import { transferUf2 } from './uf2-transfer.mjs';
import { readFile, writeFile, readdir, mkdir, cp, realpath, stat, open } from 'node:fs/promises';
import { constants } from 'node:fs';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readKeymap } from './keymap.mjs';
const exec = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const cache = path.join(root, '.local/web-apply');
const zmk = path.join(root, '.local/zmk-build/zmk/app');
const hash = value => createHash('sha256').update(value).digest('hex');
const clean = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export async function prepareProfile(profile) {
  const base = await readKeymap();
  if (!profile?.data || !Array.isArray(profile.data.layers) || profile.data.layers.length !== base.layers.length || !same(profile.data.keys, base.keys) || !same(profile.data.combos, base.combos)) throw Error('This profile does not match the keyboard layout.');
  let source = await readFile(path.join(root, 'config/eyelash_corne.keymap'), 'utf8');
  const definitions = new Map();
  const aliases = new Map([['mmv', 'mouse_move'], ['msc', 'mouse_scroll']]);
  const sources = [source];
  for (const name of await readdir(path.join(zmk, 'dts/behaviors'))) if (name.endsWith('.dtsi')) sources.push(await readFile(path.join(zmk, 'dts/behaviors', name), 'utf8'));
  for (const text of sources) for (const match of clean(text).matchAll(/(\w+):\s*\w+\s*\{([^{}]*)\}/g)) {
    const display = match[2].match(/display-name\s*=\s*"([^"]+)"/), cells = match[2].match(/#binding-cells\s*=\s*<(\d+)>/);
    if (display && cells) definitions.set(match[1], { name: display[1], cells: +cells[1], body: match[2] });
  }
  const generated = new Map(), layers = [], tokens = [];
  for (let l = 0; l < base.layers.length; l++) {
    const layer = profile.data.layers[l];
    if (!layer || layer.id !== base.layers[l].id || layer.name !== base.layers[l].name || !same(layer.encoder, base.layers[l].encoder) || !Array.isArray(layer.bindings) || layer.bindings.length !== base.keys.length) throw Error('Unsupported layer or encoder changes.');
    const bindings = [];
    for (let k = 0; k < layer.bindings.length; k++) {
      const raw = layer.bindings[k];
      if (typeof raw !== 'string' || raw.length > 200 || !/^&\w+(?:\s+(?:[A-Z][A-Z0-9_]*(?:\([A-Z0-9_()]+\))?|\d+))*$/.test(raw)) throw Error('Invalid key binding.');
      let [label, ...args] = raw.trim().split(/\s+/); label = label.slice(1);
      const definition = definitions.get(label);
      if (!definition && !aliases.has(label)) throw Error(`Unsupported binding: ${raw}`);
      if (definition && args.length > definition.cells) throw Error(`Unsupported binding: ${raw}`);
      const edit = profile.edits?.[`${l}:${k}`];
      if (edit?.time !== undefined && edit.time !== '') {
        const time = Number(edit.time);
        if (!Number.isInteger(time) || time < 1 || time > 65535) throw Error('Hold timing must be between 1 and 65535 ms.');
        if (['as', 'as_t'].includes(label)) {
          const original = +definition.body.match(/tapping-term-ms\s*=\s*<(\d+)>/)[1];
          if (time !== original) {
            const name = `profile_${label}_${time}`;
            const body = definition.body.replace(/tapping-term-ms\s*=\s*<\d+>/, `tapping-term-ms = <${time}>`).replace(/display-name\s*=\s*"[^"]+"/, `display-name = "Profile ${label} ${time} ms"`);
            generated.set(name, `${name}: ${name} {${body}};`);
            definitions.set(name, { ...definition, name: `Profile ${label} ${time} ms` }); label = name;
          }
        } else if (time !== 180) throw Error('Hold timing requires a hold action.');
      }
      const indexes = args.map(token => { tokens.push(token); return tokens.length - 1; });
      bindings.push({ raw: `&${label}${args.length ? ' ' + args.join(' ') : ''}`, name: definitions.get(label)?.name || aliases.get(label), indexes });
    }
    layers.push(bindings);
  }
  // Preprocess only validated tokens with this checkout's own pinned ZMK constants.
  const headers = ['bt', 'ext_power', 'keys', 'outputs', 'pointing', 'rgb'];
  const input = '#define BIT(n) (1 << (n))\n#define ZMK_POINTING_DEFAULT_MOVE_VAL 1200\n#define ZMK_POINTING_DEFAULT_SCRL_VAL 25\n' + headers.map(h => `#include <dt-bindings/zmk/${h}.h>`).join('\n') + '\n' + tokens.map(t => `VALUE ${t}`).join('\n');
  const expanded = await new Promise((resolve, reject) => {
    const child = spawn('cpp', ['-P', '-I', path.join(zmk, 'include'), '-I', path.join(root, '.local/zmk-build/zephyr/include'), '-'], { stdio: ['pipe', 'pipe', 'pipe'] }); let out = '', err = '';
    child.stdout.on('data', b => out += b); child.stderr.on('data', b => err += b); child.on('error', reject);
    child.on('close', code => code ? reject(Error(`Could not resolve keycodes: ${err.slice(0, 300)}`)) : resolve(out)); child.stdin.end(input);
  });
  const values = expanded.split('\n').filter(l => l.startsWith('VALUE ')).map(l => {
    const expanded = l.slice(6).replace(/\b(0x[0-9a-f]+|\d+)[uUlL]+\b/g, '$1');
    const expressions = expanded.match(/\([^]*?$/) ? [] : expanded.trim().split(/\s+/);
    if (!expressions.length) {
      let depth = 0, start = 0;
      for (let i = 0; i <= expanded.length; i++) {
        if (expanded[i] === '(') depth++;
        if (expanded[i] === ')') depth--;
        if ((i === expanded.length || /\s/.test(expanded[i])) && depth === 0) {
          if (expanded.slice(start, i).trim()) expressions.push(expanded.slice(start, i).trim());
          start = i + 1;
        }
      }
    }
    return expressions.map(expression => {
      if (!/^[\da-fxXA-F\s()|&~<>+*\/%^!-]+$/.test(expression)) throw Error(`Unknown keycode: ${expression}`);
      const result = Function(`"use strict"; return (${expression});`)();
      if (!Number.isFinite(result)) throw Error('Invalid keycode value'); return result >>> 0;
    });
  });
  if (values.length !== tokens.length) throw Error('Could not resolve keycodes');
  let index = 0;
  const keymapStart = source.indexOf('    keymap {');
  const prefix = source.slice(0, keymapStart);
  source = prefix + source.slice(keymapStart).replace(/(\w+\s*\{\s*display-name\s*=\s*"[^"]+";\s*bindings\s*=\s*<)[\s\S]*?(>;\s*sensor-bindings)/g, (all, start, end) => `${start}\n${layers[index++].map(b => b.raw).join('\n')}\n${end}`);
  if (index !== layers.length) throw Error('Could not generate keymap');
  if (generated.size) source += `\n/ { behaviors {\n${[...generated.values()].join('\n')}\n}; };\n`;
  return { source, fingerprint: hash(source), layers: layers.map(layer => layer.map(b => ({ name: b.name, params: [...b.indexes.flatMap(i => values[i]), 0, 0].slice(0, 2) }))) };
}
let job = null;
export function currentJob() { return job && { id: job.id, target: job.target, state: job.state, log: job.log.slice(-6000), error: job.error, fingerprint: job.fingerprint }; }
export async function buildFirmware(profile, target = 'left') {
  if (!['left', 'right'].includes(target)) throw Error('Invalid firmware target.');
  if (job && ['building', 'flashing'].includes(job.state)) throw Error('An update is already running.');
  const prepared = await prepareProfile(profile);
  const id = randomUUID(), dir = path.join(cache, id);
  await mkdir(dir, { recursive: true });
  for (const name of ['config', 'module', 'zephyr', 'scripts']) await cp(path.join(root, name), path.join(dir, name), { recursive: true });
  await cp(path.join(root, 'build.yaml'), path.join(dir, 'build.yaml'));
  await writeFile(path.join(dir, 'config/eyelash_corne.keymap'), prepared.source);
  // Clear only Studio keymap settings on first boot so old live overrides cannot mask new firmware.
  await writeFile(path.join(dir, 'module/src/profile_revision.c'), `#include <zephyr/kernel.h>\n#include <zephyr/settings/settings.h>\n#include <string.h>\n#include <zmk/keymap.h>\nstatic char previous[65];\nstatic int load_revision(const char *name, size_t len, settings_read_cb read_cb, void *cb_arg) { if (strcmp(name, "revision") || len != 64) return -EINVAL; return read_cb(cb_arg, previous, 64) < 0 ? -EIO : 0; }\nstatic int apply_revision(void) { const char *revision = "${prepared.fingerprint}"; if (memcmp(previous, revision, 64)) { int err = zmk_keymap_reset_settings(); if (err) return err; return settings_save_one("web_profile/revision", revision, 64); } return 0; }\nSETTINGS_STATIC_HANDLER_DEFINE(web_profile, "web_profile", NULL, load_revision, apply_revision, NULL);\n`);
  await writeFile(path.join(dir, 'module/CMakeLists.txt'), (await readFile(path.join(dir, 'module/CMakeLists.txt'), 'utf8')) + '\ntarget_sources_ifdef(CONFIG_ZMK_SPLIT_ROLE_CENTRAL app PRIVATE src/profile_revision.c)\n');
  job = { id, dir, target, state: 'building', log: '', fingerprint: prepared.fingerprint };
  const running = job;
  const child = spawn('bash', [path.join(dir, 'scripts/build-local.sh'), target, '--skip-update', '--workspace-dir', path.join(root, '.local/zmk-build'), '--artifacts-dir', path.join(dir, 'artifacts')], { cwd: dir });
  const log = b => { running.log = (running.log + b).slice(-12000); };
  child.stdout.on('data', log); child.stderr.on('data', log);
  child.on('error', e => { running.state = 'failed'; running.error = e.message; });
  child.on('close', code => { if (running.state !== 'failed') { running.state = code === 0 ? 'ready' : 'failed'; if (code !== 0) running.error = 'Firmware build failed. See build output.'; } });
  return currentJob();
}
export async function bootloaders() {
  let mounts;
  try { mounts = JSON.parse((await exec('findmnt', ['--json', '--output', 'TARGET,SOURCE,FSTYPE'])).stdout); } catch { return []; }
  const all = []; const walk = nodes => { for (const node of nodes || []) { all.push(node); walk(node.children); } }; walk(mounts.filesystems);
  const found = [];
  for (const mount of all.filter(m => ['vfat', 'msdos'].includes(m.fstype))) {
    try {
      const info = await readFile(path.join(mount.target, 'INFO_UF2.TXT'), 'utf8');
      if (!/nRF52840/i.test(info)) continue;
      const details = await stat(mount.target);
      found.push({ id: hash(mount.source + mount.target + details.dev + info), path: mount.target, name: path.basename(mount.target), info: info.slice(0, 500) });
    } catch {}
  }
  return found;
}
export async function flashFirmware(id, deviceId) {
  if (!job || job.id !== id || job.state !== 'ready') throw Error('Build firmware before flashing.');
  const devices = await bootloaders(), device = devices.find(d => d.id === deviceId);
  if (!device) throw Error('The selected bootloader disconnected. Identify the left half again.');
  const mount = await realpath(device.path), destination = path.join(mount, 'profile.uf2');
  const firmware = await readFile(path.join(job.dir, `artifacts/eyelash_corne_${job.target}.uf2`));
  if (firmware.length < 512 || firmware.readUInt32LE(0) !== 0x0a324655) throw Error('Invalid firmware artifact');
  job.state = 'flashing';
  try {
    const file = await open(destination, constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW, 0o644);
    const transfer = await transferUf2(file, firmware);
    job.state = transfer.state;
  } catch (error) { job.state = 'ready'; throw Error(`Firmware transfer could not be confirmed: ${error.message}`); }
  return currentJob();
}
