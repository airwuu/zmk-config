import { dropdown } from './dropdown.js';
import { setupApply } from './apply.js';
import { toast } from './toast.js';
const $ = selector => document.querySelector(selector);
const labels = {
  TAB: 'Tab', LEFT_SHIFT: 'Shift', LSHIFT: 'Shift', LCTRL: 'Ctrl', LGUI: 'Super', LALT: 'Alt', RALT: 'AltGr', ESC: 'Esc', SPACE: 'Space', ENTER: 'Enter', BSPC: 'Bksp',
  GRAVE: '`', LT: '<', GT: '>', MINUS: '−', PIPE: '|', CARET: '^', LBRC: '{', RBRC: '}', DLLR: '$', UNDER: '_', EXCL: '!', ASTRK: '*', FSLH: '/', EQUAL: '=', AMPS: '&', HASH: '#', LPAR: '(', RPAR: ')', SEMI: ';', DQT: '"', SQT: "'", TILDE: '~', PLUS: '+', LBKT: '[', RBKT: ']', PRCNT: '%', AT: '@', COLON: ':', COMMA: ',', DOT: '.', QMARK: '?',
  UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→', MOVE_UP: '↑', MOVE_DOWN: '↓', MOVE_LEFT: '←', MOVE_RIGHT: '→', HOME: 'Home', END: 'End', PG_UP: 'PgUp', PG_DN: 'PgDn', C_MUTE: 'Mute', C_VOLUME_UP: 'Volume up', C_VOL_DN: 'Volume down',
  RGB_OFF: 'Off', RGB_ON: 'On', RGB_HUI: 'Hue +', RGB_EFF: 'Next', RGB_EFR: 'Prev', RGB_TOG: 'Toggle', EP_ON: 'On', EP_OFF: 'Off', BT_CLR_ALL: 'Clear all', LCLK: 'Click',
};
const label = token => labels[token] ?? (/^N\d$/.test(token) ? token.slice(1) : token);
const escape = text => String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
let data, activeLayer = 0, selected = null;

function describe(binding) {
  const [behavior, ...args] = binding.split(/\s+/);
  const primary = label(args[0] || '');
  const secondary = label(args[1] || '');
  switch (behavior) {
    case '&as': case '&as_t': return { main: primary, sub: secondary, type: 'dual', name: 'Auto symbol', description: `Tap for ${primary}. Hold at least 180 ms, then release without another keypress for ${secondary}. ${behavior === '&as_t' ? 'After holding T for 180 ms, pressing another key activates NUMS until T is released. An earlier interruption sends T.' : 'Pressing another key while held sends the primary character instead.'}`, actions: [['Tap', primary], ['Hold & release', secondary]] };
    case '&tp_mt': return { main: secondary, sub: primary, type: 'dual', name: 'Modifier / tap', description: `Tap for ${secondary}; hold for ${primary}. Uses a 200 ms, tap-preferred decision window.`, actions: [['Tap', secondary], ['Hold', primary]] };
    case '&td0': return { main: 'Shift', sub: 'Esc', type: 'dual', name: 'Tap dance', description: 'One tap selects Left Shift; two taps select Escape.', actions: [['One tap', 'Left Shift'], ['Two taps', 'Escape']] };
    case '&trans': return { main: '▽', sub: '', type: 'inherited', name: 'Transparent', description: 'Falls through to the next active lower layer.', actions: [] };
    case '&none': return { main: '—', sub: '', type: 'empty', name: 'Unassigned', description: 'This position has no action on this layer.', actions: [] };
    case '&kt': return { main: primary, sub: 'toggle', type: 'system', name: 'Key toggle', description: `Toggles the ${primary} key between pressed and released.`, actions: [['Toggle', primary]] };
    case '&mmv': return { main: primary, sub: 'mouse', type: 'system', name: 'Mouse movement', description: `Moves the mouse pointer ${args[0].slice(5).toLowerCase()} while held.`, actions: [['Hold', `Move ${primary}`]] };
    case '&mkp': return { main: primary, sub: 'mouse', type: 'system', name: 'Mouse button', description: 'Presses the left mouse button.', actions: [['Press', 'Left click']] };
    case '&rgb_ug': return { main: primary, sub: 'RGB', type: 'system', name: 'RGB lighting', description: `Lighting command: ${args[0]}.`, actions: [['Action', primary]] };
    case '&ext_power': return { main: primary, sub: 'power', type: 'system', name: 'External power', description: `Turns external peripheral power ${primary.toLowerCase()}.`, actions: [['Action', `Power ${primary.toLowerCase()}`]] };
    case '&bt': return { main: primary, sub: 'Bluetooth', type: 'system', name: 'Bluetooth', description: 'Clears all saved Bluetooth bonds.', actions: [['Action', 'Clear all bonds']] };
    case '&kp': return { main: primary, sub: '', type: 'normal', name: 'Keypress', description: `Sends ${primary} while this key is pressed.`, actions: [['Press', primary]] };
    default: return { main: primary || behavior, sub: behavior, type: 'system', name: 'Custom behavior', description: binding, actions: [] };
  }
}

function mapping(index) {
  const raw = data.layers[activeLayer].bindings[index];
  // Preview a selected layer over the base layer, not a simulated active stack.
  const inherited = raw === '&trans';
  const resolved = inherited ? data.layers[0].bindings[index] : raw;
  return { raw, resolved, inherited, ...describe(inherited && $('#inherit').checked ? resolved : raw) };
}

function render() {
  const layer = data.layers[activeLayer];
  $('#layers').style.setProperty('--active-layer', activeLayer);
  $('#layers').style.setProperty('--layer-count', data.layers.length);
  $('#layers').innerHTML = data.layers.map((layer, i) => `<button role="tab" id="layer-${i}" aria-selected="${i === activeLayer}" class="layer-tab ${i === activeLayer ? 'active' : ''}" data-layer="${i}"><span>${i}</span>${escape(layer.name === 'COLEMAK_DH' ? 'Colemak-DH' : layer.name === 'NUMS' ? 'Numbers' : layer.name === 'SMBL' ? 'Symbols' : layer.name)}</button>`).join('');
  $('#layer-number').textContent = String(activeLayer).padStart(2, '0');
  $('#layer-title').textContent = ['The everyday layer', 'Numbers & navigation', 'Symbols & punctuation'][activeLayer] || layer.name;

  const query = $('#search').value.trim().toLowerCase();
  let matches = 0;
  $('#keyboard').innerHTML = '<div class="half-label left-label">LEFT HAND</div><div class="half-label right-label">RIGHT HAND</div>' + data.keys.map(key => {
    const item = mapping(key.index);
    const match = !query || `${item.raw} ${item.resolved} ${item.main} ${item.sub} ${item.name}`.toLowerCase().includes(query);
    if (match) matches++;
    const factor = .6;
    const style = `left:${key.x * factor + 22}px;top:${key.y * factor + 24}px;width:${key.w * factor - 6}px;height:${key.h * factor - 6}px;transform:rotate(${key.rotation}deg);transform-origin:${(key.rx-key.x)*factor}px ${(key.ry-key.y)*factor}px`;
    return `<button class="key ${item.type} ${item.inherited ? 'inherited-key' : ''} ${selected === key.index ? 'selected' : ''} ${!match ? 'dimmed' : ''}" style="${style}" data-key="${key.index}" aria-pressed="${selected === key.index}" aria-label="Position ${key.index}: ${escape(item.main)}, ${escape(item.name)}${item.sub ? ', ' + escape(item.sub) : ''}${item.inherited ? ', inherited' : ''}" title="${escape(item.raw)}"><span class="key-sub">${escape(item.sub)}</span><span class="key-main">${escape(item.main)}</span>${item.inherited ? '<span class="inherit-mark">·</span>' : ''}</button>`;
  }).join('');
  $('#encoder').textContent = layer.encoder[0] === '&scroll_encoder' ? 'Clockwise: scroll down · Counterclockwise: scroll up' : layer.encoder[0] === '&inc_dec_kp C_VOLUME_UP C_VOL_DN' ? 'Clockwise: volume up · Counterclockwise: volume down' : layer.encoder.join(', ');
  const combo = data.combos.find(combo => combo.binding === '&soft_off');
  $('#combo').textContent = combo ? `${combo.positions.map(i => describe(data.layers[0].bindings[i]).main).join(' + ')} together for 2 seconds to power off. Press reset to wake.` : 'No power-off combo configured.';
  $('#layers').querySelectorAll('button').forEach((button, i) => { button.classList.toggle('active', i === activeLayer); button.setAttribute('aria-selected', i === activeLayer); button.tabIndex = i === activeLayer ? 0 : -1; });
  $('#keyboard-info').textContent = $('#encoder').textContent + '. ' + $('#combo').textContent;
  inspect();
  fitKeyboard();
}

function inspect() {
  $('.details-grid').hidden = selected === null;
  if (selected === null) return;
  const item = mapping(selected);
  const effective = describe(item.resolved);
  $('#position').textContent = `POSITION ${String(selected).padStart(2, '0')}`;
  $('#inspection').innerHTML = `<p class="tiny-label">${escape(effective.name)}</p><div class="actions">${effective.actions.map(([name, value]) => `<span>${escape(name)} <strong>${escape(value)}</strong></span>`).join('')}</div><p class="description">${escape(effective.description)}</p>${item.inherited ? '<p class="inherit-note">Inherited from the base layer for this preview. On the keyboard, transparent keys follow the active layer stack.</p>' : ''}<details class="binding"><summary>Raw binding</summary><code>${escape(item.raw)}</code></details>`;

  positionInspector();
}

function positionInspector() {
  if (selected === null) return;
  const key = $(`[data-key="${selected}"]`);
  const panel = $('.details-grid');
  if (!key || panel.hidden) return;
  if (window.innerWidth < 600) {
    panel.style.left = ''; panel.style.top = ''; panel.style.maxWidth = ''; panel.style.maxHeight = '';
    return;
  }
  const rect = key.getBoundingClientRect();
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft || 0;
  const top = viewport?.offsetTop || 0;
  const width = viewport?.width || window.innerWidth;
  const height = viewport?.height || window.innerHeight;
  const margin = 12, gap = 10;
  panel.style.maxWidth = `${width - margin * 2}px`;
  panel.style.maxHeight = `${height - margin * 2}px`;
  const box = panel.getBoundingClientRect();
  const below = rect.bottom + gap;
  const above = rect.top - gap - box.height;
  const y = below + box.height <= top + height - margin ? below : above;
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  panel.style.left = `${clamp(rect.left + rect.width / 2 - box.width / 2, left + margin, left + width - box.width - margin)}px`;
  panel.style.top = `${clamp(y, top + margin, top + height - box.height - margin)}px`;
}

$('#layers').addEventListener('click', event => {
  const button = event.target.closest('[data-layer]');
  if (!button) return;
  const next = Number(button.dataset.layer); if (next === activeLayer) return;
  activeLayer = next; render(); toast(`Layer: ${data.layers[activeLayer].name}`); $(`#layer-${activeLayer}`).focus();
});
$('#layers').addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  activeLayer = event.key === 'Home' ? 0 : event.key === 'End' ? data.layers.length - 1 : (activeLayer + (event.key === 'ArrowRight' ? 1 : -1) + data.layers.length) % data.layers.length;
  render(); toast(`Layer: ${data.layers[activeLayer].name}`); $(`#layer-${activeLayer}`).focus();
});
$('#keyboard').addEventListener('click', event => {
  const button = event.target.closest('[data-key]');
  if (!button) return;
  selected = Number(button.dataset.key);
  $('#keyboard .selected')?.classList.remove('selected');
  $('#keyboard [aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
  button.classList.add('selected'); button.setAttribute('aria-pressed', 'true'); inspect();
  $('.details-grid').focus({ preventScroll: true });
});
let searchTimer;
function updateSearch() {
  if (!data) return;
  render();
  clearTimeout(searchTimer);
  if ($('#search').value.trim() && !$('#keyboard .key:not(.dimmed)')) searchTimer = setTimeout(() => toast('No matching keys'), 300);
}
$('#search').addEventListener('input', updateSearch);
$('#inherit').addEventListener('change', () => { if (data) { render(); toast($('#inherit').checked ? 'Inherited keys shown' : 'Inherited keys hidden'); } });
$('#reload').addEventListener('click', load);
async function load() {
  $('#reload').disabled = true;
  const refreshing = Boolean(data);
  if (refreshing) toast('Refreshing keymap…');
  $('#retry').hidden = true; $('#retry').disabled = true;
  try {
    const response = await fetch('/api/keymap');
    if (!response.ok) throw new Error('Could not read the keymap. Check the source files and server output, then reload.');
    data = await response.json();
    activeLayer = Math.min(activeLayer, data.layers.length - 1);
    if (selected !== null) selected = Math.min(selected, data.keys.length - 1);
    render();
    if (refreshing) toast('Keymap refreshed');
  } catch (error) { toast(error.message, 'error'); $('#retry').hidden = false; }
  finally { $('#reload').disabled = false; $('#retry').disabled = false; }
}
$('#retry').addEventListener('click', load);
load();

function fitKeyboard() {
  const area = $('.keyboard-scroll');
  const minKeySize = data ? Math.min(...data.keys.map(key => Math.min(key.w, key.h) * .6 - 6)) : 54;
  const minimumScale = Math.max(1, 44 / minKeySize);
  const scale = Math.max(minimumScale, Math.min(1.15, (area.clientWidth - 48) / 1094));
  $('#keyboard').style.setProperty('--keyboard-scale', scale);
  $('.keyboard-stage').style.width = `${1094 * scale}px`;
  $('.keyboard-stage').style.height = `${348 * scale}px`;
  positionInspector();
}
new ResizeObserver(fitKeyboard).observe($('.keyboard-scroll'));
fitKeyboard();

const icon = paths => `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
// Lucide icons (ISC license): ellipsis and x.
$('#menu-button').innerHTML = icon('<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>');
$('#close-inspector').innerHTML = icon('<path d="M18 6 6 18M6 6l12 12"/>');
function closeInspector() { const previous = selected; selected = null; render(); $(`[data-key="${previous}"]`)?.focus(); }
$('#close-inspector').onclick = closeInspector;
$('#menu-button').onclick = () => { $('#options').hidden = !$('#options').hidden; $('#menu-button').setAttribute('aria-expanded', !$('#options').hidden); if (!$('#options').hidden) $('#option-search').focus(); };
$('#option-search').oninput = event => { $('#search').value = event.target.value; updateSearch(); };
$('#option-inherit').onchange = event => { $('#inherit').checked = event.target.checked; if(data) render(); };
document.addEventListener('keydown', event => { if(event.key === 'Escape') { if(!$('#options').hidden) { $('#options').hidden = true; $('#menu-button').setAttribute('aria-expanded','false'); $('#menu-button').focus(); } else if(selected !== null) closeInspector(); } });

new ResizeObserver(positionInspector).observe($('.details-grid'));
window.visualViewport?.addEventListener('resize', positionInspector);
window.visualViewport?.addEventListener('scroll', positionInspector);

$('.keyboard-scroll').addEventListener('scroll', positionInspector);

// Profile drafts retain the complete parsed keymap and independent per-key edits.
const profileStore = 'eyelash-editor-profiles-v1';
let profiles = JSON.parse(localStorage.getItem(profileStore) || '[]'), profileId = null;
const group = new Set();
const bar = document.createElement('div');
bar.id = 'profile-tools';
// Lucide icons (ISC): chevron-down, plus, copy, pencil, trash-2.
const profileIcons = {
  chevron: '<path d="m6 9 6 6 6-6"/>',
  new: '<path d="M12 5v14M5 12h14"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  rename: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4"/>',
  delete: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6"/>',
};
bar.innerHTML = `<button id="profile-pill" aria-expanded="false" aria-controls="profile-panel" disabled><span>Profiles</span>${icon(profileIcons.chevron)}</button><div id="profile-panel" hidden><label>Profile<select aria-label="Profile"></select></label><div class="profile-actions" role="group" aria-label="Manage profile">${[['new', 'New profile'], ['copy', 'Duplicate profile'], ['rename', 'Rename profile'], ['delete', 'Delete profile']].map(([action, label]) => `<button id="${action}-profile" aria-label="${label}" title="${label}">${icon(profileIcons[action])}</button>`).join('')}</div></div>`;
const selectLayer = document.createElement('button');
selectLayer.id = 'select-layer'; selectLayer.textContent = 'Select layer';
$('#options').append(selectLayer);
document.querySelector('main').prepend(bar);
const editor = document.createElement('section'); editor.id = 'batch-editor'; editor.hidden = true;
editor.innerHTML = '<strong id="selection-count"></strong><label>Tap <input id="edit-tap" placeholder="Mixed / unchanged"></label><label>Hold & release <input id="edit-hold" placeholder="Mixed / unchanged"></label><label>Hold threshold <input id="edit-time" type="number" min="1" max="65535" placeholder="Mixed / unchanged"> ms</label><p>Search key names or symbols, then choose a suggestion. Special mappings stay unchanged unless you replace an action.</p><button id="apply-keys">Apply</button><button id="undo-keys">Undo</button><button id="clear-keys">Clear</button><button id="export-profile">Download profile</button>';
document.querySelector('main').append(editor);
let undo = null;
function saveProfiles() { localStorage.setItem(profileStore, JSON.stringify(profiles)); queueMicrotask(() => document.dispatchEvent(new Event('profile-changed'))); }
function refreshProfiles() {
  bar.querySelector('select').innerHTML = profiles.map(p => `<option value="${p.id}">${escape(p.name)}</option>`).join('');
  bar.querySelector('select').value = profileId;
  $('#profile-pill span').textContent = currentProfile()?.name || 'Profiles';
  $('#profile-pill').disabled = !currentProfile();
  $('#profile-pill').title = currentProfile()?.name || 'Profiles';
  $('#delete-profile').disabled = profiles.length < 2;
}
const profileDropdown = dropdown($('#profile-pill'), $('#profile-panel'));
function closeProfiles(returnFocus = false) { profileDropdown.close(returnFocus); }
bar.addEventListener('click', e => { if (e.target.closest('#profile-panel button')) closeProfiles(true); });
function currentProfile() { return profiles.find(p => p.id === profileId); }
function chooseProfile(id) { const changed = profileId !== null && profileId !== id; profileId = id; data = structuredClone(currentProfile().data); group.clear(); selected = null; activeLayer = Math.min(activeLayer, data.layers.length - 1); refreshProfiles(); render(); showEditor(); document.dispatchEvent(new Event('profile-changed')); if (changed) toast(`Profile: ${currentProfile().name}`); }
function createProfile(name, source) { const p = { id: crypto.randomUUID(), name, data: structuredClone(source), edits: {} }; profiles.push(p); saveProfiles(); chooseProfile(p.id); toast(`Profile created: ${name}`); }
const initProfiles = setInterval(() => { if (!data) return; clearInterval(initProfiles); if (!profiles.length) createProfile('Everyday', data); else chooseProfile(profiles[0].id); }, 100);
bar.querySelector('select').onchange = e => { chooseProfile(e.target.value); closeProfiles(true); };
$('#new-profile').onclick = () => { const name = prompt('Profile name'); if (name?.trim()) createProfile(name.trim(), data); };
$('#copy-profile').onclick = () => { const old = currentProfile(); createProfile(old.name + ' copy', data); currentProfile().edits = structuredClone(old.edits); saveProfiles(); };
$('#rename-profile').onclick = () => { const name = prompt('Profile name', currentProfile().name); if(name?.trim()) { currentProfile().name = name.trim(); saveProfiles(); refreshProfiles(); toast(`Profile renamed: ${name.trim()}`); } };
$('#delete-profile').onclick = () => { if(profiles.length < 2 || !confirm('Delete this profile?')) return; profiles = profiles.filter(p => p.id !== profileId); saveProfiles(); chooseProfile(profiles[0].id); toast('Profile deleted'); };
function settings(i) { const raw = data.layers[activeLayer].bindings[i], parts = raw.split(/\s+/); return currentProfile().edits[activeLayer + ':' + i] || (['&as','&as_t'].includes(parts[0]) ? {tap:parts[1],hold:parts[2],time:180} : parts[0] === '&kp' ? {tap:parts.slice(1).join(' '),hold:'Disabled',time:''} : {tap:'',hold:'',time:''}); }
function showEditor() { document.dispatchEvent(new Event('key-editor-update')); editor.hidden = !group.size; $('.details-grid').hidden = true; $('#selection-count').textContent = group.size + ' keys selected'; for(const [field,id] of [['tap','edit-tap'],['hold','edit-hold'],['time','edit-time']]) { const values = [...group].map(i => settings(i)[field]); $('#'+id).value = values.length && values.every(v => v === values[0]) ? values[0] : ''; } document.querySelectorAll('[data-key]').forEach(el => { const yes = group.has(Number(el.dataset.key)); el.classList.toggle('selected',yes); el.setAttribute('aria-pressed',yes); }); }
$('#keyboard').addEventListener('click', e => { const key = e.target.closest('[data-key]'); if(!key) return; e.stopImmediatePropagation(); const i = Number(key.dataset.key); if(!e.shiftKey) group.clear(); if(group.has(i)) group.delete(i); else group.add(i); showEditor(); }, true);
$('#select-layer').onclick = () => { data.keys.forEach(k => group.add(k.index)); showEditor(); };
$('#clear-keys').onclick = () => { group.clear(); showEditor(); };
$('#layers').addEventListener('click', () => { group.clear(); showEditor(); });
$('#apply-keys').onclick = () => { const tap = $('#edit-tap').value.trim(), hold = $('#edit-hold').value.trim(), time = $('#edit-time').value; if(time && (!Number.isInteger(Number(time)) || +time < 1 || +time > 65535)) return; if([tap,hold].some(v => v && v !== 'Disabled' && !/^[A-Z][A-Z0-9_]*(?:\([A-Z0-9_]+\))?$/.test(v))) { alert('Use a ZMK keycode or Disabled.'); return; } undo = structuredClone(currentProfile()); for(const i of group) { const old = settings(i); if(!tap && !hold && !old.tap) continue; const next = {...old}; if(tap) next.tap=tap; if(hold) next.hold=hold; if(time) next.time=+time; currentProfile().edits[activeLayer+':'+i]=next; if(next.hold === 'Disabled' && next.tap) data.layers[activeLayer].bindings[i] = next.tap === 'Disabled' ? '&none' : '&kp '+next.tap; else if(next.tap && next.hold) data.layers[activeLayer].bindings[i]=(data.layers[activeLayer].bindings[i].startsWith('&as_t ') ? '&as_t ' : '&as ')+(next.tap === 'Disabled' ? 'NONE' : next.tap)+' '+(next.hold === 'Disabled' ? 'NONE' : next.hold); } currentProfile().data=structuredClone(data); saveProfiles(); render(); showEditor(); toast('Key changes saved'); };
$('#undo-keys').onclick = () => { if(!undo) return; const id = profileId; profiles[profiles.findIndex(p=>p.id===id)] = undo; undo=null; saveProfiles(); chooseProfile(id); toast('Key changes undone'); };
$('#export-profile').onclick = () => { const blob = new Blob([JSON.stringify(currentProfile(),null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=currentProfile().name+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); };
let drag=null, suppressSelectionClick=false;
const rectangle=document.createElement('div'); rectangle.id='selection-box'; document.body.append(rectangle);
$('.keyboard-scroll').addEventListener('pointerdown',e=>{ suppressSelectionClick=false; if(e.button !== 0 || e.target.closest('button') || e.pointerType==='touch') return; drag={x:e.clientX,y:e.clientY,base:e.shiftKey?new Set(group):new Set()}; e.preventDefault(); });
window.addEventListener('pointermove',e=>{ if(!drag)return; if (!drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y) < 4) return; drag.moved=true; const x=Math.min(drag.x,e.clientX),y=Math.min(drag.y,e.clientY),w=Math.abs(e.clientX-drag.x),h=Math.abs(e.clientY-drag.y); Object.assign(rectangle.style,{display:'block',left:x+'px',top:y+'px',width:w+'px',height:h+'px'}); group.clear(); drag.base.forEach(i=>group.add(i)); document.querySelectorAll('[data-key]').forEach(el=>{const r=el.getBoundingClientRect(); if(r.right>=x && r.left<=x+w && r.bottom>=y && r.top<=y+h)group.add(+el.dataset.key);}); showEditor(); });
window.addEventListener('pointerup',()=>{
  suppressSelectionClick=Boolean(drag?.moved);
  drag=null; rectangle.style.display='none';
});
window.addEventListener('pointercancel',()=>{drag=null;rectangle.style.display='none';});
document.addEventListener('click', e => {
  // A completed marquee produces a click too; retain its selection.
  if (suppressSelectionClick) { suppressSelectionClick=false; e.stopPropagation(); return; }
  if (e.target.closest('button, input, select, textarea, a, label, summary, #batch-editor, #profile-tools, #options, .details-grid, .key-suggestions')) return;
  group.clear(); selected=null; showEditor();
}, true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){group.clear();showEditor();}});

// Key names and descriptions from ZMK keys.h (MIT, ZMK Contributors).
const keyCatalog = [["SYSTEM_POWER", "System Power Down"], ["SYS_PWR", "System Power Down"], ["SYSTEM_SLEEP", "System Sleep"], ["SYS_SLEEP", "System Sleep"], ["SYSTEM_WAKE_UP", "System Wake Up"], ["SYS_WAKE", "System Wake Up"], ["A", "Keyboard a and A"], ["B", "Keyboard b and B"], ["C", "Keyboard c and C"], ["D", "Keyboard d and D"], ["E", "Keyboard e and E"], ["F", "Keyboard f and F"], ["G", "Keyboard g and G"], ["H", "Keyboard h and H"], ["I", "Keyboard i and I"], ["J", "Keyboard j and J"], ["K", "Keyboard k and K"], ["L", "Keyboard l and L"], ["M", "Keyboard m and M"], ["N", "Keyboard n and N"], ["O", "Keyboard o and O"], ["P", "Keyboard p and P"], ["Q", "Keyboard q and Q"], ["R", "Keyboard r and R"], ["S", "Keyboard s and S"], ["T", "Keyboard t and T"], ["U", "Keyboard u and U"], ["V", "Keyboard v and V"], ["W", "Keyboard w and W"], ["X", "Keyboard x and X"], ["Y", "Keyboard y and Y"], ["Z", "Keyboard z and Z"], ["NUMBER_1", "Keyboard 1 and ! (Exclamation)"], ["N1", "Keyboard 1 and ! (Exclamation)"], ["NUM_1", "Keyboard 1 and ! (Exclamation)"], ["EXCLAMATION", "Keyboard ! (Exclamation)"], ["EXCL", "Keyboard ! (Exclamation)"], ["BANG", "Keyboard ! (Exclamation)"], ["NUMBER_2", "Keyboard 2 and @ (At sign)"], ["N2", "Keyboard 2 and @ (At sign)"], ["NUM_2", "Keyboard 2 and @ (At sign)"], ["AT_SIGN", "Keyboard @ (At sign)"], ["AT", "Keyboard @ (At sign)"], ["ATSN", "Keyboard @ (At sign)"], ["NUMBER_3", "Keyboard 3 and # (Hash/Number)"], ["N3", "Keyboard 3 and # (Hash/Number)"], ["NUM_3", "Keyboard 3 and # (Hash/Number)"], ["HASH", "Keyboard # (Hash/Number)"], ["POUND", "Keyboard # (Hash/Number)"], ["NUMBER_4", "Keyboard 4 and $ (Dollar)"], ["N4", "Keyboard 4 and $ (Dollar)"], ["NUM_4", "Keyboard 4 and $ (Dollar)"], ["DOLLAR", "Keyboard $ (Dollar)"], ["DLLR", "Keyboard $ (Dollar)"], ["NUMBER_5", "Keyboard 5 and % (Percent)"], ["N5", "Keyboard 5 and % (Percent)"], ["NUM_5", "Keyboard 5 and % (Percent)"], ["PERCENT", "Keyboard % (Percent)"], ["PRCNT", "Keyboard % (Percent)"], ["PRCT", "Keyboard % (Percent)"], ["NUMBER_6", "Keyboard 6 and ^ (Caret)"], ["N6", "Keyboard 6 and ^ (Caret)"], ["NUM_6", "Keyboard 6 and ^ (Caret)"], ["CARET", "Keyboard ^ (Caret)"], ["CRRT", "Keyboard ^ (Caret)"], ["NUMBER_7", "Keyboard 7 and & (Ampersand)"], ["N7", "Keyboard 7 and & (Ampersand)"], ["NUM_7", "Keyboard 7 and & (Ampersand)"], ["AMPERSAND", "Keyboard & (Ampersand)"], ["AMPS", "Keyboard & (Ampersand)"], ["NUMBER_8", "Keyboard 8 and * (Asterisk)"], ["N8", "Keyboard 8 and * (Asterisk)"], ["NUM_8", "Keyboard 8 and * (Asterisk)"], ["ASTERISK", "Keyboard * (Asterisk)"], ["ASTRK", "Keyboard * (Asterisk)"], ["STAR", "Keyboard * (Asterisk)"], ["NUMBER_9", "Keyboard 9 and ( (Left Parenthesis)"], ["N9", "Keyboard 9 and ( (Left Parenthesis)"], ["NUM_9", "Keyboard 9 and ( (Left Parenthesis)"], ["LEFT_PARENTHESIS", "Keyboard ( (Left Parenthesis)"], ["LPAR", "Keyboard ( (Left Parenthesis)"], ["LPRN", "Keyboard ( (Left Parenthesis)"], ["NUMBER_0", "Keyboard 0 and ) (Right Parenthesis)"], ["N0", "Keyboard 0 and ) (Right Parenthesis)"], ["NUM_0", "Keyboard 0 and ) (Right Parenthesis)"], ["RIGHT_PARENTHESIS", "Keyboard ) (Right Parenthesis)"], ["RPAR", "Keyboard ) (Right Parenthesis)"], ["RPRN", "Keyboard ) (Right Parenthesis)"], ["RETURN", "Keyboard Return (Enter)"], ["ENTER", "Keyboard Return (Enter)"], ["RET", "Keyboard Return (Enter)"], ["ESCAPE", "Keyboard Escape"], ["ESC", "Keyboard Escape"], ["BACKSPACE", "Keyboard Backspace"], ["BSPC", "Keyboard Backspace"], ["BKSP", "Keyboard Backspace"], ["TAB", "Keyboard Tab"], ["SPACE", "Keyboard Space"], ["SPC", "Keyboard Space"], ["MINUS", "Keyboard - and _ (Minus and Underscore)"], ["UNDERSCORE", "Keyboard _ (Underscore)"], ["UNDER", "Keyboard _ (Underscore)"], ["EQUAL", "Keyboard = and + (Equal and Plus)"], ["EQL", "Keyboard = and + (Equal and Plus)"], ["PLUS", "Keyboard + (Plus)"], ["LEFT_BRACKET", "Keyboard [ and { (Left Bracket and Left Brace)"], ["LBKT", "Keyboard [ and { (Left Bracket and Left Brace)"], ["LEFT_BRACE", "Keyboard { (Left Brace)"], ["LBRC", "Keyboard { (Left Brace)"], ["LCUR", "Keyboard { (Left Brace)"], ["RIGHT_BRACKET", "Keyboard ] and } (Right Bracket and Right Brace)"], ["RBKT", "Keyboard ] and } (Right Bracket and Right Brace)"], ["RIGHT_BRACE", "Keyboard } (Right Brace)"], ["RBRC", "Keyboard } (Right Brace)"], ["RCUR", "Keyboard } (Right Brace)"], ["BACKSLASH", "Keyboard \\ and | (Backslash and Pipe)"], ["BSLH", "Keyboard \\ and | (Backslash and Pipe)"], ["PIPE", "Keyboard | (Pipe)"], ["NON_US_HASH", "Keyboard Non-US # and ~ (Non-US Hash/Number and Tilde)"], ["NUHS", "Keyboard Non-US # and ~ (Non-US Hash/Number and Tilde)"], ["TILDE2", "Keyboard ~ (Tilde)"], ["SEMICOLON", "Keyboard ; and : (Semicolon and Colon)"], ["SEMI", "Keyboard ; and : (Semicolon and Colon)"], ["SCLN", "Keyboard ; and : (Semicolon and Colon)"], ["COLON", "Keyboard : (Colon)"], ["COLN", "Keyboard : (Colon)"], ["SINGLE_QUOTE", "Keyboard ' and \" (Apostrophe and Quote)"], ["SQT", "Keyboard ' and \" (Apostrophe and Quote)"], ["APOSTROPHE", "Keyboard ' and \" (Apostrophe and Quote)"], ["APOS", "Keyboard ' and \" (Apostrophe and Quote)"], ["QUOT", "Keyboard ' and \" (Apostrophe and Quote)"], ["DOUBLE_QUOTES", "Keyboard \" (Quote)"], ["DQT", "Keyboard \" (Quote)"], ["GRAVE", "Keyboard ` and ~ (Grave Accent and Tilde)"], ["GRAV", "Keyboard ` and ~ (Grave Accent and Tilde)"], ["TILDE", "Keyboard ~ (Tilde)"], ["TILD", "Keyboard ~ (Tilde)"], ["COMMA", "Keyboard , and < (Comma and Less Than)"], ["CMMA", "Keyboard , and < (Comma and Less Than)"], ["LESS_THAN", "Keyboard < (Less Than)"], ["LT", "Keyboard < (Less Than)"], ["LABT", "Keyboard < (Less Than)"], ["PERIOD", "Keyboard . and > (Period and Greater Than)"], ["DOT", "Keyboard . and > (Period and Greater Than)"], ["GREATER_THAN", "Keyboard > (Greater Than)"], ["GT", "Keyboard > (Greater Than)"], ["RABT", "Keyboard > (Greater Than)"], ["SLASH", "Keyboard / and ? (Forward Slash and Question)"], ["FSLH", "Keyboard / and ? (Forward Slash and Question)"], ["QUESTION", "Keyboard ? (Question)"], ["QMARK", "Keyboard ? (Question)"], ["CAPSLOCK", "Keyboard Caps Lock"], ["CAPS", "Keyboard Caps Lock"], ["CLCK", "Keyboard Caps Lock"], ["F1", "Keyboard F1"], ["F2", "Keyboard F2"], ["F3", "Keyboard F3"], ["F4", "Keyboard F4"], ["F5", "Keyboard F5"], ["F6", "Keyboard F6"], ["F7", "Keyboard F7"], ["F8", "Keyboard F8"], ["F9", "Keyboard F9"], ["F10", "Keyboard F10"], ["F11", "Keyboard F11"], ["F12", "Keyboard F12"], ["PRINTSCREEN", "Keyboard Print Screen"], ["PSCRN", "Keyboard Print Screen"], ["PRSC", "Keyboard Print Screen"], ["SCROLLLOCK", "Keyboard Scroll Lock"], ["SLCK", "Keyboard Scroll Lock"], ["SCLK", "Keyboard Scroll Lock"], ["PAUSE_BREAK", "Keyboard Pause/Break"], ["PAUS", "Keyboard Pause/Break"], ["INSERT", "Keyboard Insert"], ["INS", "Keyboard Insert"], ["HOME", "Keyboard Home"], ["PAGE_UP", "Keyboard Page Up"], ["PG_UP", "Keyboard Page Up"], ["PGUP", "Keyboard Page Up"], ["DELETE", "Keyboard Delete"], ["DEL", "Keyboard Delete"], ["END", "Keyboard End"], ["PAGE_DOWN", "Keyboard Page Down"], ["PG_DN", "Keyboard Page Down"], ["PGDN", "Keyboard Page Down"], ["RIGHT_ARROW", "Keyboard Right Arrow"], ["RIGHT", "Keyboard Right Arrow"], ["RARW", "Keyboard Right Arrow"], ["LEFT_ARROW", "Keyboard Left Arrow"], ["LEFT", "Keyboard Left Arrow"], ["LARW", "Keyboard Left Arrow"], ["DOWN_ARROW", "Keyboard Down Arrow"], ["DOWN", "Keyboard Down Arrow"], ["DARW", "Keyboard Down Arrow"], ["UP_ARROW", "Keyboard Up Arrow"], ["UP", "Keyboard Up Arrow"], ["UARW", "Keyboard Up Arrow"], ["KP_NUMLOCK", "Keypad Numlock and Clear"], ["KP_NUM", "Keypad Numlock and Clear"], ["KP_NLCK", "Keypad Numlock and Clear"], ["CLEAR2", "Keypad Clear"], ["KP_DIVIDE", "Keypad / (Slash/Divide)"], ["KP_SLASH", "Keypad / (Slash/Divide)"], ["KDIV", "Keypad / (Slash/Divide)"], ["KP_MULTIPLY", "Keypad * (Multiply)"], ["KP_ASTERISK", "Keypad * (Multiply)"], ["KMLT", "Keypad * (Multiply)"], ["KP_MINUS", "Keypad - (Minus)"], ["KP_SUBTRACT", "Keypad - (Minus)"], ["KMIN", "Keypad - (Minus)"], ["KP_PLUS", "Keypad + (Plus)"], ["KPLS", "Keypad + (Plus)"], ["KP_ENTER", "Keypad Enter"], ["KP_NUMBER_1", "Keypad 1"], ["KP_N1", "Keypad 1"], ["KP_NUMBER_2", "Keypad 2"], ["KP_N2", "Keypad 2"], ["KP_NUMBER_3", "Keypad 3"], ["KP_N3", "Keypad 3"], ["KP_NUMBER_4", "Keypad 4"], ["KP_N4", "Keypad 4"], ["KP_NUMBER_5", "Keypad 5"], ["KP_N5", "Keypad 5"], ["KP_NUMBER_6", "Keypad 6"], ["KP_N6", "Keypad 6"], ["KP_NUMBER_7", "Keypad 7"], ["KP_N7", "Keypad 7"], ["KP_NUMBER_8", "Keypad 8"], ["KP_N8", "Keypad 8"], ["KP_NUMBER_9", "Keypad 9"], ["KP_N9", "Keypad 9"], ["KP_NUMBER_0", "Keypad 0"], ["KP_N0", "Keypad 0"], ["KP_DOT", "Keypad . (Dot)"], ["NON_US_BACKSLASH", "Keyboard Non-US \\ and | (Non-us Backslash and Pipe)"], ["NON_US_BSLH", "Keyboard Non-US \\ and | (Non-us Backslash and Pipe)"], ["NUBS", "Keyboard Non-US \\ and | (Non-us Backslash and Pipe)"], ["PIPE2", "Keyboard Pipe"], ["K_APPLICATION", "Keyboard Application (Context Menu)"], ["K_APP", "Keyboard Application (Context Menu)"], ["K_CONTEXT_MENU", "Keyboard Application (Context Menu)"], ["K_CMENU", "Keyboard Application (Context Menu)"], ["GUI", "Keyboard Application (Context Menu)"], ["K_POWER", "Keyboard Power"], ["K_PWR", "Keyboard Power"], ["KP_EQUAL", "Keypad = (Equal)"], ["F13", "Keyboard F13"], ["F14", "Keyboard F14"], ["F15", "Keyboard F15"], ["F16", "Keyboard F16"], ["F17", "Keyboard F17"], ["F18", "Keyboard F18"], ["F19", "Keyboard F19"], ["F20", "Keyboard F20"], ["F21", "Keyboard F21"], ["F22", "Keyboard F22"], ["F23", "Keyboard F23"], ["F24", "Keyboard F24"], ["K_EXECUTE", "Keyboard Execute"], ["K_EXEC", "Keyboard Execute"], ["K_HELP", "Keyboard Help"], ["K_MENU", "Keyboard Menu"], ["K_SELECT", "Keyboard Select"], ["K_STOP", "Keyboard Stop"], ["K_AGAIN", "Keyboard Again"], ["K_REDO", "Keyboard Again"], ["K_UNDO", "Keyboard Undo"], ["UNDO", "Keyboard Undo"], ["K_CUT", "Keyboard Cut"], ["CUT", "Keyboard Cut"], ["K_COPY", "Keyboard Copy"], ["COPY", "Keyboard Copy"], ["K_PASTE", "Keyboard Paste"], ["PSTE", "Keyboard Paste"], ["K_FIND", "Keyboard Find"], ["K_MUTE", "Keyboard Mute"], ["K_VOLUME_UP", "Keyboard Volume Up"], ["K_VOL_UP", "Keyboard Volume Up"], ["VOLU", "Keyboard Volume Up"], ["K_VOLUME_DOWN", "Keyboard Volume Down"], ["K_VOL_DN", "Keyboard Volume Down"], ["VOLD", "Keyboard Volume Down"], ["LOCKING_CAPS", "Keyboard Locking Caps Lock"], ["LCAPS", "Keyboard Locking Caps Lock"], ["LOCKING_NUM", "Keyboard Locking Num Lock"], ["LNLCK", "Keyboard Locking Num Lock"], ["LOCKING_SCROLL", "Keyboard Locking Scroll Lock"], ["LSLCK", "Keyboard Locking Scroll Lock"], ["KP_COMMA", "Keypad , (Comma)"], ["KP_EQUAL_AS400", "Keypad = (Equal) AS/400"], ["INTERNATIONAL_1", "Keyboard International 1"], ["INT1", "Keyboard International 1"], ["INT_RO", "Keyboard International 1"], ["INTERNATIONAL_2", "Keyboard International 2"], ["INT2", "Keyboard International 2"], ["INT_KATAKANAHIRAGANA", "Keyboard International 2"], ["INT_KANA", "Keyboard International 2"], ["INTERNATIONAL_3", "Keyboard International 3"], ["INT3", "Keyboard International 3"], ["INT_YEN", "Keyboard International 3"], ["INTERNATIONAL_4", "Keyboard International 4"], ["INT4", "Keyboard International 4"], ["INT_HENKAN", "Keyboard International 4"], ["INTERNATIONAL_5", "Keyboard International 5"], ["INT5", "Keyboard International 5"], ["INT_MUHENKAN", "Keyboard International 5"], ["INTERNATIONAL_6", "Keyboard International 6"], ["INT6", "Keyboard International 6"], ["INT_KPJPCOMMA", "Keyboard International 6"], ["INTERNATIONAL_7", "Keyboard International 7"], ["INT7", "Keyboard International 7"], ["INTERNATIONAL_8", "Keyboard International 8"], ["INT8", "Keyboard International 8"], ["INTERNATIONAL_9", "Keyboard International 9"], ["INT9", "Keyboard International 9"], ["LANGUAGE_1", "Keyboard Language 1"], ["LANG1", "Keyboard Language 1"], ["LANG_HANGEUL", "Keyboard Language 1"], ["LANGUAGE_2", "Keyboard Language 2"], ["LANG2", "Keyboard Language 2"], ["LANG_HANJA", "Keyboard Language 2"], ["LANGUAGE_3", "Keyboard Language 3"], ["LANG3", "Keyboard Language 3"], ["LANG_KATAKANA", "Keyboard Language 3"], ["LANGUAGE_4", "Keyboard Language 4"], ["LANG4", "Keyboard Language 4"], ["LANG_HIRAGANA", "Keyboard Language 4"], ["LANGUAGE_5", "Keyboard Language 5"], ["LANG5", "Keyboard Language 5"], ["LANG_ZENKAKUHANKAKU", "Keyboard Language 5"], ["LANGUAGE_6", "Keyboard Language 6"], ["LANG6", "Keyboard Language 6"], ["LANGUAGE_7", "Keyboard Language 7"], ["LANG7", "Keyboard Language 7"], ["LANGUAGE_8", "Keyboard Language 8"], ["LANG8", "Keyboard Language 8"], ["LANGUAGE_9", "Keyboard Language 9"], ["LANG9", "Keyboard Language 9"], ["ALT_ERASE", "Keyboard Alternate Erase"], ["SYSREQ", "Keyboard SysReq/Attention"], ["ATTENTION", "Keyboard SysReq/Attention"], ["K_CANCEL", "Keyboard Cancel"], ["CLEAR", "Keyboard Clear"], ["PRIOR", "Keyboard Prior"], ["RETURN2", "Keyboard Return"], ["RET2", "Keyboard Return"], ["SEPARATOR", "Keyboard Separator"], ["OUT", "Keyboard Out"], ["OPER", "Keyboard Oper"], ["CLEAR_AGAIN", "Keyboard Clear/Again"], ["CRSEL", "Keyboard CrSel/Props"], ["EXSEL", "Keyboard ExSel"], ["CURU", "Keyboard Currency Unit"], ["KP_LEFT_PARENTHESIS", "Keypad ( (Left Parenthesis)"], ["KP_LPAR", "Keypad ( (Left Parenthesis)"], ["KP_RIGHT_PARENTHESIS", "Keypad ) (Right Parenthesis)"], ["KP_RPAR", "Keypad ) (Right Parenthesis)"], ["KSPC", "Keypad Space"], ["KP_CLEAR", "Keypad Clear"], ["LEFT_CONTROL", "Keyboard Left Control"], ["LCTRL", "Keyboard Left Control"], ["LCTL", "Keyboard Left Control"], ["LEFT_SHIFT", "Keyboard Left Shift"], ["LSHIFT", "Keyboard Left Shift"], ["LSHFT", "Keyboard Left Shift"], ["LSFT", "Keyboard Left Shift"], ["LEFT_ALT", "Keyboard Left Alt"], ["LALT", "Keyboard Left Alt"], ["LEFT_GUI", "Keyboard Left GUI (Windows / Command / Meta)"], ["LGUI", "Keyboard Left GUI (Windows / Command / Meta)"], ["LEFT_WIN", "Keyboard Left GUI (Windows / Command / Meta)"], ["LWIN", "Keyboard Left GUI (Windows / Command / Meta)"], ["LEFT_COMMAND", "Keyboard Left GUI (Windows / Command / Meta)"], ["LCMD", "Keyboard Left GUI (Windows / Command / Meta)"], ["LEFT_META", "Keyboard Left GUI (Windows / Command / Meta)"], ["LMETA", "Keyboard Left GUI (Windows / Command / Meta)"], ["RIGHT_CONTROL", "Keyboard Right Control"], ["RCTRL", "Keyboard Right Control"], ["RCTL", "Keyboard Right Control"], ["RIGHT_SHIFT", "Keyboard Right Shift"], ["RSHIFT", "Keyboard Right Shift"], ["RSHFT", "Keyboard Right Shift"], ["RSFT", "Keyboard Right Shift"], ["RIGHT_ALT", "Keyboard Right Alt"], ["RALT", "Keyboard Right Alt"], ["RIGHT_GUI", "Keyboard Right GUI (Windows / Command / Meta)"], ["RGUI", "Keyboard Right GUI (Windows / Command / Meta)"], ["RIGHT_WIN", "Keyboard Right GUI (Windows / Command / Meta)"], ["RWIN", "Keyboard Right GUI (Windows / Command / Meta)"], ["RIGHT_COMMAND", "Keyboard Right GUI (Windows / Command / Meta)"], ["RCMD", "Keyboard Right GUI (Windows / Command / Meta)"], ["RIGHT_META", "Keyboard Right GUI (Windows / Command / Meta)"], ["RMETA", "Keyboard Right GUI (Windows / Command / Meta)"], ["K_PLAY_PAUSE", "Keyboard Play/Pause"], ["K_PP", "Keyboard Play/Pause"], ["K_STOP2", "Keyboard Stop"], ["K_PREVIOUS", "Keyboard Previous"], ["K_PREV", "Keyboard Previous"], ["K_NEXT", "Keyboard Next"], ["K_EJECT", "Keyboard Eject"], ["K_VOLUME_UP2", "Keyboard Volume Up"], ["K_VOL_UP2", "Keyboard Volume Up"], ["K_VOLUME_DOWN2", "Keyboard Volume Down"], ["K_VOL_DN2", "Keyboard Volume Down"], ["K_MUTE2", "Keyboard Mute"], ["K_WWW", "Keyboard WWW"], ["K_BACK", "Keyboard Back"], ["K_FORWARD", "Keyboard Forward"], ["K_STOP3", "Keyboard Stop"], ["K_FIND2", "Keyboard Find"], ["K_SCROLL_UP", "Keyboard Scroll Up"], ["K_SCROLL_DOWN", "Keyboard Scroll Down"], ["K_EDIT", "Keyboard Edit"], ["K_SLEEP", "Keyboard Sleep"], ["K_LOCK", "Keyboard Lock"], ["K_SCREENSAVER", "Keyboard Lock"], ["K_COFFEE", "Keyboard Lock"], ["K_REFRESH", "Keyboard Refresh"], ["K_CALCULATOR", "Keyboard Calculator"], ["K_CALC", "Keyboard Calculator"], ["C_POWER", "Consumer Power"], ["C_PWR", "Consumer Power"], ["C_RESET", "Consumer Reset"], ["C_SLEEP", "Consumer Sleep"], ["C_SLEEP_MODE", "Consumer Sleep Mode"], ["C_MENU", "Consumer Menu"], ["C_MENU_PICK", "Consumer Menu Pick"], ["C_MENU_SELECT", "Consumer Menu Pick"], ["C_MENU_UP", "Consumer Menu Up"], ["C_MENU_DOWN", "Consumer Menu Down"], ["C_MENU_LEFT", "Consumer Menu Left"], ["C_MENU_RIGHT", "Consumer Menu Right"], ["C_MENU_ESCAPE", "Consumer Menu Escape"], ["C_MENU_ESC", "Consumer Menu Escape"], ["C_MENU_INCREASE", "Consumer Menu Value Increase"], ["C_MENU_INC", "Consumer Menu Value Increase"], ["C_MENU_DECREASE", "Consumer Menu Value Decrease"], ["C_MENU_DEC", "Consumer Menu Value Decrease"], ["C_DATA_ON_SCREEN", "Consumer Data On Screen"], ["C_CAPTIONS", "Consumer Closed Caption"], ["C_SUBTITLES", "Consumer Closed Caption"], ["C_SNAPSHOT", "Consumer Snapshot"], ["C_PIP", "Consumer Picture-in-Picture Toggle"], ["C_RED_BUTTON", "Consumer Red Menu Button"], ["C_RED", "Consumer Red Menu Button"], ["C_GREEN_BUTTON", "Consumer Green Menu Button"], ["C_GREEN", "Consumer Green Menu Button"], ["C_BLUE_BUTTON", "Consumer Blue Menu Button"], ["C_BLUE", "Consumer Blue Menu Button"], ["C_YELLOW_BUTTON", "Consumer Yellow Menu Button"], ["C_YELLOW", "Consumer Yellow Menu Button"], ["C_ASPECT", "Consumer Aspect"], ["C_BRIGHTNESS_INC", "Consumer Display Brightness Increment"], ["C_BRI_INC", "Consumer Display Brightness Increment"], ["C_BRI_UP", "Consumer Display Brightness Increment"], ["C_BRIGHTNESS_DEC", "Consumer Display Brightness Decrement"], ["C_BRI_DEC", "Consumer Display Brightness Decrement"], ["C_BRI_DN", "Consumer Display Brightness Decrement"], ["C_BACKLIGHT_TOGGLE", "Consumer Display Backlight Toggle"], ["C_BKLT_TOG", "Consumer Display Backlight Toggle"], ["C_BRIGHTNESS_MINIMUM", "Consumer Display Set Brightness to Minimum"], ["C_BRI_MIN", "Consumer Display Set Brightness to Minimum"], ["C_BRIGHTNESS_MAXIMUM", "Consumer Display Set Brightness to Maximum"], ["C_BRI_MAX", "Consumer Display Set Brightness to Maximum"], ["C_BRIGHTNESS_AUTO", "Consumer Display Set Auto Brightness"], ["C_BRI_AUTO", "Consumer Display Set Auto Brightness"], ["C_MEDIA_STEP", "Consumer Mode Step"], ["C_MODE_STEP", "Consumer Mode Step"], ["C_RECALL_LAST", "Consumer Recall Last"], ["C_CHAN_LAST", "Consumer Recall Last"], ["C_MEDIA_COMPUTER", "Consumer Media Select Computer"], ["C_MEDIA_TV", "Consumer Media Select TV"], ["C_MEDIA_WWW", "Consumer Media Select WWW"], ["C_MEDIA_DVD", "Consumer Media Select DVD"], ["C_MEDIA_PHONE", "Consumer Media Select Telephone"], ["C_MEDIA_GUIDE", "Consumer Media Select Program Guide"], ["C_MEDIA_VIDEOPHONE", "Consumer Media Select Video Phone"], ["C_MEDIA_GAMES", "Consumer Media Select Games"], ["C_MEDIA_MESSAGES", "Consumer Media Select Messages"], ["C_MEDIA_CD", "Consumer Media Select CD"], ["C_MEDIA_VCR", "Consumer Media Select VCR"], ["C_MEDIA_TUNER", "Consumer Media Select Tuner"], ["C_QUIT", "Consumer Quit"], ["C_HELP", "Consumer Help"], ["C_MEDIA_TAPE", "Consumer Media Select Tape"], ["C_MEDIA_CABLE", "Consumer Media Select Cable"], ["C_MEDIA_SATELLITE", "Consumer Media Select Satellite"], ["C_MEDIA_HOME", "Consumer Media Select Home"], ["C_CHANNEL_INC", "Consumer Channel Increment"], ["C_CHAN_INC", "Consumer Channel Increment"], ["C_CHANNEL_DEC", "Consumer Channel Decrement"], ["C_CHAN_DEC", "Consumer Channel Decrement"], ["C_MEDIA_VCR_PLUS", "Consumer VCR Plus"], ["C_PLAY", "Consumer Play"], ["C_PAUSE", "Consumer Pause"], ["C_RECORD", "Consumer Record"], ["C_REC", "Consumer Record"], ["C_FAST_FORWARD", "Consumer Fast Forward"], ["C_FF", "Consumer Fast Forward"], ["C_REWIND", "Consumer Rewind"], ["C_RW", "Consumer Rewind"], ["C_NEXT", "Consumer Scan Next Track"], ["M_NEXT", "Consumer Scan Next Track"], ["C_PREVIOUS", "Consumer Scan Previous Track"], ["C_PREV", "Consumer Scan Previous Track"], ["M_PREV", "Consumer Scan Previous Track"], ["C_STOP", "Consumer Stop"], ["M_STOP", "Consumer Stop"], ["C_EJECT", "Consumer Eject"], ["M_EJCT", "Consumer Eject"], ["C_RANDOM_PLAY", "Consumer Random Play"], ["C_SHUFFLE", "Consumer Random Play"], ["C_REPEAT", "Consumer Repeat"], ["C_SLOW_TRACKING", "Consumer Slow Tracking"], ["C_SLOW2", "Consumer Slow Tracking"], ["C_STOP_EJECT", "Consumer Stop/Eject"], ["C_PLAY_PAUSE", "Consumer Play/Pause"], ["C_PP", "Consumer Play/Pause"], ["M_PLAY", "Consumer Play/Pause"], ["C_VOICE_COMMAND", "Consumer Voice Command"], ["C_MUTE", "Consumer Mute"], ["M_MUTE", "Consumer Mute"], ["C_BASS_BOOST", "Consumer Bass Boost"], ["C_VOLUME_UP", "Consumer Volume Increment"], ["C_VOL_UP", "Consumer Volume Increment"], ["M_VOLU", "Consumer Volume Increment"], ["C_VOLUME_DOWN", "Consumer Volume Decrement"], ["C_VOL_DN", "Consumer Volume Decrement"], ["M_VOLD", "Consumer Volume Decrement"], ["C_SLOW", "Consumer Slow"], ["C_ALTERNATE_AUDIO_INCREMENT", "Consumer Alternate Audio Increment"], ["C_ALT_AUDIO_INC", "Consumer Alternate Audio Increment"], ["C_AL_CCC", "Consumer AL Consumer Control Configuration"], ["C_AL_WORD", "Consumer AL Word Processor"], ["C_AL_TEXT_EDITOR", "Consumer AL Text Editor"], ["C_AL_SPREADSHEET", "Consumer AL Spreadsheet"], ["C_AL_SHEET", "Consumer AL Spreadsheet"], ["C_AL_GRAPHICS_EDITOR", "Consumer AL Graphics Editor"], ["C_AL_PRESENTATION", "Consumer AL Presentation App"], ["C_AL_DATABASE", "Consumer AL Database App"], ["C_AL_DB", "Consumer AL Database App"], ["C_AL_EMAIL", "Consumer AL Email Reader"], ["C_AL_MAIL", "Consumer AL Email Reader"], ["C_AL_NEWS", "Consumer AL Newsreader"], ["C_AL_VOICEMAIL", "Consumer AL Voicemail"], ["C_AL_CONTACTS", "Consumer AL Contacts/Address Book"], ["C_AL_ADDRESS_BOOK", "Consumer AL Contacts/Address Book"], ["C_AL_CALENDAR", "Consumer AL Calendar/Schedule"], ["C_AL_CAL", "Consumer AL Calendar/Schedule"], ["C_AL_TASK_MANAGER", "Consumer AL Task/Project Manager"], ["C_AL_JOURNAL", "Consumer AL Log/Journal/Timecard"], ["C_AL_FINANCE", "Consumer AL Checkbook/Finance"], ["C_AL_CALCULATOR", "Consumer AL Calculator"], ["C_AL_CALC", "Consumer AL Calculator"], ["C_AL_AV_CAPTURE_PLAYBACK", "Consumer AL A/V Capture/Playback"], ["C_AL_MY_COMPUTER", "Consumer AL Local Machine Browser"], ["C_AL_WWW", "Consumer AL Internet Browser"], ["C_AL_NETWORK_CHAT", "Consumer AL Network Chat"], ["C_AL_CHAT", "Consumer AL Network Chat"], ["C_AL_LOGOFF", "Consumer AL Logoff"], ["C_AL_LOCK", "Consumer AL Terminal Lock/Screensaver"], ["C_AL_SCREENSAVER", "Consumer AL Terminal Lock/Screensaver"], ["C_AL_COFFEE", "Consumer AL Terminal Lock/Screensaver"], ["C_AL_CONTROL_PANEL", "Consumer AL Control Panel"], ["C_AL_SELECT_TASK", "Consumer AL Select Task/Application"], ["C_AL_NEXT_TASK", "Consumer AL Next Task/Application"], ["C_AL_PREVIOUS_TASK", "Consumer AL Previous Task/Application"], ["C_AL_PREV_TASK", "Consumer AL Previous Task/Application"], ["C_AL_HELP", "Consumer AL Integrated Help Center"], ["C_AL_DOCUMENTS", "Consumer AL Documents"], ["C_AL_DOCS", "Consumer AL Documents"], ["C_AL_SPELLCHECK", "Consumer AL Spell Check"], ["C_AL_SPELL", "Consumer AL Spell Check"], ["C_AL_KEYBOARD_LAYOUT", "Consumer AL Keyboard Layout"], ["C_AL_SCREEN_SAVER", "Consumer AL Screen Saver"], ["C_AL_FILE_BROWSER", "Consumer AL File Browser"], ["C_AL_FILES", "Consumer AL File Browser"], ["C_AL_IMAGE_BROWSER", "Consumer AL Image Browser"], ["C_AL_IMAGES", "Consumer AL Image Browser"], ["C_AL_AUDIO_BROWSER", "Consumer AL Audio Browser"], ["C_AL_AUDIO", "Consumer AL Audio Browser"], ["C_AL_MUSIC", "Consumer AL Audio Browser"], ["C_AL_MOVIE_BROWSER", "Consumer AL Movie Browser"], ["C_AL_MOVIES", "Consumer AL Movie Browser"], ["C_AL_INSTANT_MESSAGING", "Consumer AL Instant Messaging"], ["C_AL_IM", "Consumer AL Instant Messaging"], ["C_AL_OEM_FEATURES", "Consumer AL OEM Features/Tips/Tutorial Browser"], ["C_AL_TIPS", "Consumer AL OEM Features/Tips/Tutorial Browser"], ["C_AL_TUTORIAL", "Consumer AL OEM Features/Tips/Tutorial Browser"], ["C_AC_NEW", "Consumer AC New"], ["C_AC_OPEN", "Consumer AC Open"], ["C_AC_CLOSE", "Consumer AC Close"], ["C_AC_EXIT", "Consumer AC Exit"], ["C_AC_SAVE", "Consumer AC Save"], ["C_AC_PRINT", "Consumer AC Print"], ["C_AC_PROPERTIES", "Consumer AC Properties"], ["C_AC_PROPS", "Consumer AC Properties"], ["C_AC_UNDO", "Consumer AC Undo"], ["C_AC_COPY", "Consumer AC Copy"], ["C_AC_CUT", "Consumer AC Cut"], ["C_AC_PASTE", "Consumer AC Paste"], ["C_AC_FIND", "Consumer AC Find"], ["C_AC_SEARCH", "Consumer AC Search"], ["C_AC_GOTO", "Consumer AC Go To"], ["C_AC_HOME", "Consumer AC Home"], ["C_AC_BACK", "Consumer AC Back"], ["C_AC_FORWARD", "Consumer AC Forward"], ["C_AC_STOP", "Consumer AC Stop"], ["C_AC_REFRESH", "Consumer AC Refresh"], ["C_AC_BOOKMARKS", "Consumer AC Bookmarks"], ["C_AC_FAVORITES", "Consumer AC Bookmarks"], ["C_AC_FAVOURITES", "Consumer AC Bookmarks"], ["C_AC_ZOOM_IN", "Consumer AC Zoom In"], ["C_AC_ZOOM_OUT", "Consumer AC Zoom Out"], ["C_AC_ZOOM", "Consumer AC Zoom"], ["C_AC_VIEW_TOGGLE", "Consumer AC View Toggle"], ["C_AC_SCROLL_UP", "Consumer AC Scroll Up"], ["C_AC_SCROLL_DOWN", "Consumer AC Scroll Down"], ["C_AC_EDIT", "Consumer AC Edit"], ["C_AC_CANCEL", "Consumer AC Cancel"], ["C_AC_INSERT", "Consumer AC Insert Mode"], ["C_AC_INS", "Consumer AC Insert Mode"], ["C_AC_DEL", "Consumer AC Delete"], ["C_AC_REDO", "Consumer AC Redo/Repeat"], ["C_AC_REPLY", "Consumer AC Reply"], ["C_AC_FORWARD_MAIL", "Consumer AC Forward Msg"], ["C_AC_SEND", "Consumer AC Send"], ["C_AC_DESKTOP_SHOW_ALL_WINDOWS", "Consumer AC Desktop Show All Windows"], ["C_AC_DESKTOP_SHOW_ALL_APPLICATIONS", "Consumer AC Desktop Show All Applications"], ["C_KEYBOARD_INPUT_ASSIST_PREVIOUS", "Consumer Keyboard Input Assist Previous"], ["C_KBIA_PREV", "Consumer Keyboard Input Assist Previous"], ["C_KEYBOARD_INPUT_ASSIST_NEXT", "Consumer Keyboard Input Assist Next"], ["C_KBIA_NEXT", "Consumer Keyboard Input Assist Next"], ["C_KEYBOARD_INPUT_ASSIST_PREVIOUS_GROUP", "Consumer Keyboard Input Assist Previous Group"], ["C_KBIA_PREV_GRP", "Consumer Keyboard Input Assist Previous Group"], ["C_KEYBOARD_INPUT_ASSIST_NEXT_GROUP", "Consumer Keyboard Input Assist Next Group"], ["C_KBIA_NEXT_GRP", "Consumer Keyboard Input Assist Next Group"], ["C_KEYBOARD_INPUT_ASSIST_ACCEPT", "Consumer Keyboard Input Assist Accept"], ["C_KBIA_ACCEPT", "Consumer Keyboard Input Assist Accept"], ["C_KEYBOARD_INPUT_ASSIST_CANCEL", "Consumer Keyboard Input Assist Cancel"], ["C_KBIA_CANCEL", "Consumer Keyboard Input Assist Cancel"], ["C_AC_NEXT_KEYBOARD_LAYOUT_SELECT", "Apple Globe key"], ["GLOBE", "Apple Globe key"]];

const normalizeKeySearch = value => value.toLowerCase().replace(/[ _-]/g, '');
const familiarKeys = {'!':'EXCL','@':'AT','#':'HASH','$':'DLLR','%':'PRCNT','^':'CARET','&':'AMPS','*':'ASTRK','(':'LPAR',')':'RPAR','-':'MINUS','_':'UNDER','+':'PLUS','=':'EQUAL','?':'QMARK','/':'FSLH',',':'COMMA','.':'DOT',backspace:'BSPC',escape:'ESC',delete:'DEL',return:'ENTER',spacebar:'SPACE',control:'LCTRL',ctrl:'LCTRL',shift:'LEFT_SHIFT',alt:'LALT',super:'LGUI',win:'LGUI',command:'LGUI',off:'Disabled',disabled:'Disabled'};
function correctedKey(value) {
  const text = value.trim(), normalized = normalizeKeySearch(text);
  if (familiarKeys[text]) return familiarKeys[text];
  if (familiarKeys[normalized]) return familiarKeys[normalized];
  const exact = keyCatalog.find(([code]) => normalizeKeySearch(code) === normalized);
  return exact ? exact[0] : text;
}
function attachKeySuggestions(input) {
  input.removeAttribute('list'); input.autocomplete = 'off'; input.spellcheck = false;
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  const list = document.createElement('div'); list.className = 'key-suggestions';
  list.id = input.id + '-suggestions'; list.setAttribute('role','listbox'); list.setAttribute('aria-label','ZMK key suggestions'); list.hidden=true;
  document.body.append(list); input.setAttribute('aria-controls',list.id);
  let results=[], active=-1;
  function close() { list.hidden=true; input.setAttribute('aria-expanded','false'); input.removeAttribute('aria-activedescendant'); active=-1; }
  function positionSuggestions() {
    if (list.hidden) return;
    if (editor.hidden || !input.getClientRects().length) { close(); return; }
    const rect = input.getBoundingClientRect();
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
    const width = viewport?.width || window.innerWidth, height = viewport?.height || window.innerHeight;
    const gap = 8, margin = 12;
    const below = Math.max(0, top + height - rect.bottom - gap - margin);
    const above = Math.max(0, rect.top - top - gap - margin);
    const openBelow = below >= 200 || below >= above;
    list.style.width = Math.min(rect.width, width - margin * 2) + 'px';
    list.style.maxHeight = Math.min(200, openBelow ? below : above) + 'px';
    list.style.left = Math.max(left + margin, Math.min(rect.left, left + width - list.offsetWidth - margin)) + 'px';
    list.style.top = (openBelow ? rect.bottom + gap : rect.top - gap - list.offsetHeight) + 'px';
  }
  document.addEventListener('key-editor-update', close);
  window.addEventListener('resize', positionSuggestions);
  document.addEventListener('scroll', e => { if (!list.contains(e.target)) positionSuggestions(); }, true);
  window.visualViewport?.addEventListener('resize', positionSuggestions);
  window.visualViewport?.addEventListener('scroll', positionSuggestions);
  function select(index) { if(!results[index])return; input.value=results[index][0]; close(); input.dispatchEvent(new Event('input',{bubbles:true})); close(); }
  function highlight(index) {
    active=index;
    [...list.children].forEach((el,i)=>el.setAttribute('aria-selected',String(i===active)));
    if(active>=0){input.setAttribute('aria-activedescendant',list.children[active].id);list.children[active].scrollIntoView({block:'nearest'});}
  }
  function update() {
    const query=normalizeKeySearch(input.value);
    const preferred=correctedKey(input.value);
    results=[['Disabled','No action'],...keyCatalog].map(entry=>{
      const code=normalizeKeySearch(entry[0]),name=normalizeKeySearch(entry[1]);
      const score=entry[0]===preferred?0:code===query?1:code.startsWith(query)?2:name.startsWith(query)?3:code.includes(query)||name.includes(query)?4:99;
      return {entry,score};
    }).filter(item=>item.score<99).sort((a,b)=>a.score-b.score).slice(0,12).map(item=>item.entry);
    list.replaceChildren(); active=-1;
    results.forEach(([code,description],index)=>{
      const option=document.createElement('div'); option.id=list.id+'-'+index; option.setAttribute('role','option'); option.setAttribute('aria-selected','false');
      const name=document.createElement('strong');name.textContent=code;
      const detail=document.createElement('span');detail.textContent=description;
      option.append(name,detail); option.addEventListener('pointerdown',e=>e.preventDefault()); option.onclick=()=>select(index); list.append(option);
    });
    if(!results.length){ const empty=document.createElement('p');empty.textContent='No matching key names';list.append(empty); }
    list.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');positionSuggestions();
  }
  input.addEventListener('input',update);input.addEventListener('focus',update);
  input.addEventListener('blur',()=>{input.value=correctedKey(input.value);close();});
  input.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!list.hidden){e.stopPropagation();e.preventDefault();close();return;}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();if(list.hidden)update();if(results.length)highlight((active+(e.key==='ArrowDown'?1:results.length-1)+results.length)%results.length);
    }else if(e.key==='Enter'&&!list.hidden){e.preventDefault();if(results.length)select(active<0?0:active);}
    else if(e.key==='Tab'&&!list.hidden&&active>=0)select(active);
  });
}
['edit-tap','edit-hold'].forEach(id=>attachKeySuggestions(document.getElementById(id)));

setupApply(currentProfile);
