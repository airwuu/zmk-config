import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const clean = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const bindings = text => [...text.matchAll(/&[a-zA-Z_][\w]*(?:\s+[^&<>]+)?/g)].map(m => m[0].trim().replace(/\s+/g, ' '));

// Read the project's explicit DTS bindings and physical attributes. This is
// intentionally not a C preprocessor; unsupported/mismatched layouts fail visibly.
export async function readKeymap() {
  const [keymap, layout] = await Promise.all([
    readFile(new URL('config/eyelash_corne.keymap', root), 'utf8'),
    readFile(new URL('config/boards/shields/eyelash_corne/eyelash_corne-layouts.dtsi', root), 'utf8'),
  ]);
  const keys = [...clean(layout).matchAll(/<&key_physical_attrs\s+([^>]+)>/g)].map((m, index) => {
    const values = m[1].replace(/[()]/g, '').trim().split(/\s+/).map(Number);
    if (values.length !== 7 || values.some(n => !Number.isFinite(n))) throw new Error('Unsupported physical layout');
    const [w, h, x, y, rotation, rx, ry] = values;
    return { index, w, h, x, y, rotation: rotation / 100, rx, ry };
  });
  const source = clean(keymap);
  const keymapBlock = source.slice(source.indexOf('    keymap {'));
  const layers = [...keymapBlock.matchAll(/(\w+)\s*\{\s*display-name\s*=\s*"([^"]+)";\s*bindings\s*=\s*<([\s\S]*?)>;\s*sensor-bindings\s*=\s*<([\s\S]*?)>;/g)].map((m, index) => ({ index, id: m[1], name: m[2], bindings: bindings(m[3]), encoder: bindings(m[4]) }));
  if (!keys.length || !layers.length || layers.some(layer => layer.bindings.length !== keys.length)) {
    throw new Error('Keymap and physical layout do not match. Check the source files.');
  }
  const combos = [...source.matchAll(/(\w+)\s*\{\s*bindings\s*=\s*<([^>]+)>;\s*key-positions\s*=\s*<([^>]+)>;/g)].map(m => ({ name: m[1], binding: m[2].trim(), positions: m[3].trim().split(/\s+/).map(Number) }));
  return { keys, layers, combos, source: 'config/eyelash_corne.keymap', layoutSource: 'config/boards/shields/eyelash_corne/eyelash_corne-layouts.dtsi' };
}
