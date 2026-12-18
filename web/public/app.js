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
  $('#layers').innerHTML = data.layers.map((layer, i) => `<button role="tab" id="layer-${i}" aria-selected="${i === activeLayer}" class="layer-tab ${i === activeLayer ? 'active' : ''}" data-layer="${i}"><span>${String(i).padStart(2, '0')}</span>${escape(layer.name === 'COLEMAK_DH' ? 'Colemak-DH' : layer.name === 'NUMS' ? 'Numbers' : layer.name === 'SMBL' ? 'Symbols' : layer.name)}</button>`).join('');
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
  $('#status').textContent = query ? (matches ? `${matches} matching key${matches === 1 ? '' : 's'} on ${layer.name}` : 'No matching keys. Try another name or binding.') : activeLayer && $('#inherit').checked ? 'Transparent keys preview their base-layer action.' : 'Select a key. See what it does.';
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
  activeLayer = Number(button.dataset.layer); render(); $(`#layer-${activeLayer}`).focus();
});
$('#layers').addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  activeLayer = event.key === 'Home' ? 0 : event.key === 'End' ? data.layers.length - 1 : (activeLayer + (event.key === 'ArrowRight' ? 1 : -1) + data.layers.length) % data.layers.length;
  render(); $(`#layer-${activeLayer}`).focus();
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
$('#search').addEventListener('input', () => { if (data) render(); });
$('#inherit').addEventListener('change', () => { if (data) render(); });
$('#reload').addEventListener('click', load);
async function load() {
  $('#reload').disabled = true;
  $('#status').classList.remove('error');
  $('#status').textContent = data ? 'Refreshing your keymap…' : 'Reading your keymap…';
  $('#retry').hidden = true; $('#retry').disabled = true;
  try {
    const response = await fetch('/api/keymap');
    if (!response.ok) throw new Error('Could not read the keymap. Check the source files and server output, then reload.');
    data = await response.json();
    activeLayer = Math.min(activeLayer, data.layers.length - 1);
    if (selected !== null) selected = Math.min(selected, data.keys.length - 1);
    render();
  } catch (error) { $('#status').textContent = error.message; $('#status').classList.add('error'); $('#retry').hidden = false; }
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
  $('.scroll-hint').hidden = area.clientWidth >= 1094 * scale + 48;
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
$('#option-search').oninput = event => { $('#search').value = event.target.value; if(data) render(); };
$('#option-inherit').onchange = event => { $('#inherit').checked = event.target.checked; if(data) render(); };
document.addEventListener('keydown', event => { if(event.key === 'Escape') { if(!$('#options').hidden) { $('#options').hidden = true; $('#menu-button').setAttribute('aria-expanded','false'); $('#menu-button').focus(); } else if(selected !== null) closeInspector(); } });

new ResizeObserver(positionInspector).observe($('.details-grid'));
window.visualViewport?.addEventListener('resize', positionInspector);
window.visualViewport?.addEventListener('scroll', positionInspector);

$('.keyboard-scroll').addEventListener('scroll', positionInspector);
