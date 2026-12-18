// Minimal protobuf codec for the pinned ZMK Studio protocol. Unknown fields are retained/skipped.
export const uint = n => { const bytes = []; n = Number(n) >>> 0; do { const b = n & 127; n >>>= 7; bytes.push(b | (n ? 128 : 0)); } while (n); return bytes; };
export const field = (n, value) => typeof value === 'number' ? [...uint(n * 8), ...uint(value)] : [...uint(n * 8 + 2), ...uint(value.length), ...value];
export function decode(bytes) {
  let offset = 0; const result = {};
  const read = () => { let n = 0, shift = 0, b; do { if (offset >= bytes.length || shift > 35) throw Error('Invalid Studio response'); b = bytes[offset++]; n += (b & 127) * 2 ** shift; shift += 7; } while (b & 128); return n; };
  while (offset < bytes.length) {
    const tag = read(), wire = tag & 7, key = tag >>> 3; let value;
    if (wire === 0) value = read();
    else if (wire === 2) { const size = read(); if (offset + size > bytes.length) throw Error('Truncated Studio response'); value = bytes.slice(offset, offset += size); }
    else if (wire === 5 || wire === 1) { offset += wire === 5 ? 4 : 8; continue; }
    else throw Error('Unsupported Studio response');
    (result[key] ||= []).push(value);
  }
  return result;
}
const one = (m, n, fallback = 0) => m[n]?.[0] ?? fallback;
const nested = (m, n) => decode(one(m, n, []));
const string = bytes => new TextDecoder().decode(new Uint8Array(bytes));
export const frame = bytes => new Uint8Array([0xab, ...bytes.flatMap(b => b >= 0xab && b <= 0xad ? [0xac, b] : [b]), 0xad]);
export class Studio {
  constructor(onChange) { this.onChange = onChange; this.pending = new Map(); this.id = 0; this.ready = false; }
  async connect(port) {
    await this.disconnect(); this.keymap = null; this.port = port;
    try {
      await port.open({ baudRate: 115200 });
      this.reader = port.readable.getReader(); this.writer = port.writable.getWriter();
      this.readTask = this.read();
      const info = decode(await this.rpc(3, 1, 1));
      this.name = string(one(info, 1, [])); this.serial = Array.from(one(info, 2, [])).map(b => b.toString(16).padStart(2, '0')).join('');
      if (!/corne/i.test(this.name)) throw Error('This device is not a Corne keyboard.');
      this.connected = true;
      this.readError = '';
      try { await this.refresh(); } catch (error) { this.keymap = null; this.behaviors = []; this.readError = error.message; }
      this.onChange();
    } catch (error) { await this.disconnect(); throw error; }
  }
  async read() {
    let data = null, escaped = false;
    try {
      for (;;) {
        const { value, done } = await this.reader.read(); if (done) break;
        for (const b of value) {
          if (escaped) { data?.push(b); escaped = false; }
          else if (b === 0xab) data = [];
          else if (b === 0xac && data) escaped = true;
          else if (b === 0xad && data) {
            const response = decode(data); data = null;
            if (response[1]) {
              const msg = nested(response, 1), id = one(msg, 1), pending = this.pending.get(id);
              if (pending) { this.pending.delete(id); clearTimeout(pending.timer); pending.resolve(msg); }
            } else if (response[2]) {
              const core = nested(nested(response, 2), 2);
              if (core[1]) { this.ready = one(core, 1) === 1; this.onChange(); }
            }
          } else if (data) { data.push(b); if (data.length > 1000000) throw Error('Oversized Studio message'); }
        }
      }
    } catch (error) { this.lastError = error.message; }
    finally { this.connected = false; this.ready = false; for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(Error('Keyboard disconnected')); } this.pending.clear(); this.onChange(); }
  }
  async rpc(subsystem, operation, payload) {
    if (!this.writer) throw Error('Connect the left half first.');
    const timeoutMs = this.deadline ? Math.min(6000, this.deadline - Date.now()) : 6000;
    if (timeoutMs <= 0) throw Error('Verification timed out.');
    const id = ++this.id;
    const response = new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(Error('Keyboard did not respond. Reconnect and try again.')); }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
    });
    try { await this.writer.write(frame([...field(1, id), ...field(subsystem, field(operation, payload))])); }
    catch (error) { const p = this.pending.get(id); if (p) { clearTimeout(p.timer); this.pending.delete(id); p.reject(error); } }
    const message = await response;
    if (message[2]) throw Error(one(nested(message, 2), 2) === 1 ? 'Unlock the keyboard to apply changes.' : 'The keyboard rejected the Studio request.');
    const sub = nested(message, subsystem);
    if (!sub[operation]) throw Error('Unexpected Studio response');
    return one(sub, operation);
  }
  async refresh() {
    this.ready = await this.rpc(3, 2, 1) === 1;
    this.keymap = this.parseKeymap(await this.rpc(5, 1, 1));
    this.behaviors = [];
    const listed = decode(await this.rpc(4, 1, 1)); let ids = [];
    for (const value of listed[1] || []) {
      if (typeof value === 'number') ids.push(value);
      else { let n = 0, shift = 0; for (const b of value) { n += (b & 127) * 2 ** shift; if (b & 128) shift += 7; else { ids.push(n); n = 0; shift = 0; } } }
    }
    for (const id of ids) {
      const m = decode(await this.rpc(4, 2, field(1, id)));
      this.behaviors.push({ id: one(m, 1), name: string(one(m, 2, [])), writable: !!m[3]?.length });
    }
  }
  parseKeymap(bytes) {
    return (decode(bytes)[1] || []).map(bytes => {
      const layer = decode(bytes);
      return { id: one(layer, 1), name: string(one(layer, 2, [])), bindings: (layer[3] || []).map(bytes => {
        const b = decode(bytes), id = one(b, 1);
        return { id: (id >>> 1) ^ -(id & 1), params: [one(b, 2), one(b, 3)] };
      }) };
    });
  }
  async apply(changes) {
    if (await this.rpc(5, 3, 1)) throw Error('The keyboard has unsaved changes from another editor. Save or discard those first.');
    try {
      for (const change of changes) {
        const b = change.binding;
        const binding = [...field(1, (b.id << 1) ^ (b.id >> 31)), ...field(2, b.params[0]), ...field(3, b.params[1])];
        const result = await this.rpc(5, 2, [...field(1, change.layer), ...field(2, change.position), ...field(3, binding)]);
        if (result !== 0) throw Error('The keyboard rejected a mapping. Firmware may need updating.');
      }
      const saved = decode(await this.rpc(5, 4, 1));
      if (one(saved, 1) !== 1) throw Error('The keyboard could not save the mappings.');
      this.keymap = this.parseKeymap(await this.rpc(5, 1, 1));
      for (const change of changes) {
        const actual = this.keymap.find(l => l.id === change.layer)?.bindings[change.position];
        if (JSON.stringify(actual) !== JSON.stringify(change.binding)) throw Error('Mapping verification failed. Reconnect before trying again.');
      }
    } catch (error) {
      try { await this.rpc(5, 5, 1); this.keymap = this.parseKeymap(await this.rpc(5, 1, 1)); }
      catch { this.ready = false; }
      throw error;
    }
  }
  async disconnect() {
    this.connected = false; this.ready = false;
    if (this.reader) { try { await this.reader.cancel(); await this.readTask; this.reader.releaseLock(); } catch {} }
    if (this.writer) { try { this.writer.releaseLock(); } catch {} }
    if (this.port) { try { await this.port.close(); } catch {} }
    this.reader = this.writer = this.port = null; this.onChange();
  }
}
