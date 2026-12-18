import { dropdown } from './dropdown.js';
import { Studio } from './studio.js';
import { updatePlan } from './update-plan.js';
// Lucide icons (ISC): save, keyboard, cpu, chevron-down.
const paths = {
  save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7H7v7M7 3v5h8"/>',
  keyboard: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M8 16h8"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9zM9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"/>',
  loader: '<path d="M12 3a9 9 0 1 1-9 9"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
};
const icon = name => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
export function setupApply(getProfile) {
  const area = document.createElement('div'); area.id = 'apply-tools';
  area.innerHTML = `<button id="apply-menu-button" class="control-pill">${icon('save')}<span>Apply</span>${icon('chevron')}</button><div id="apply-menu" hidden><button role="menuitem" id="apply-mappings" tabindex="-1">${icon('keyboard')}<span>Mappings only<small></small></span></button><button role="menuitem" id="apply-firmware" tabindex="-1">${icon('cpu')}<span>Apply firmware<small></small></span></button></div>`;
  const controls = document.createElement('div'); controls.id = 'keyboard-controls';
  document.querySelector('main').append(controls);
  controls.append(area);
  const halves = document.createElement('div'); halves.id = 'half-status'; halves.setAttribute('aria-label', 'Keyboard update connections');
  halves.innerHTML = ['left', 'right'].map(side => `<button class="control-pill half-pill" data-half="${side}"><svg class="half-icon half-icon-${side}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h14v10l4 3-2 3-7-4H3z"/><path d="M6 8h1m3 0h1m3 0h.01M6 11h1m3 0h1m3 0h.01M6 14h1m3 0h1m4 2 2 1"/></svg><span class="half-state sr-only">Unavailable</span></button>`).join('');
  controls.prepend(halves);
  controls.append(document.querySelector('#menu-button'));
  const status = document.createElement('p'); status.id = 'apply-status'; status.setAttribute('role', 'status'); document.querySelector('.workspace').append(status);
  const dialog = document.createElement('dialog'); dialog.id = 'hardware-dialog';
  dialog.innerHTML = '<h2 id="hardware-title"></h2><p class="hardware-message" role="status"></p><div class="hardware-actions"></div><pre class="build-log" tabindex="0" role="region" aria-label="Firmware build log" hidden></pre><button class="control-pill close-hardware">Close</button>';
  dialog.setAttribute('aria-labelledby', 'hardware-title');
  document.body.append(dialog); dialog.querySelector('.close-hardware').onclick = () => dialog.close();
  const menu = dropdown(area.querySelector('#apply-menu-button'), area.querySelector('#apply-menu'), { menu: true });
  let token, devices = [], assignments = {}, prepared, error = '', busy = false, preparing = false, generation = 0, plan = {}, lastProfile = '', job = null, selectedSide = 'left', pendingFingerprint, connecting = false, waitingForBootloader = false, bootloaderBaseline = null, bootloaderView = '';
  dialog.addEventListener('close', () => { waitingForBootloader = false; });
  const studio = new Studio(() => { render(); });
  const say = text => { status.textContent = text; };
  async function api(url, body) {
    const response = await fetch(url, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Keyboard-Token': token }, body: JSON.stringify(body) });
    const result = await response.json(); if (!response.ok) throw Error(result.error || 'Request failed'); return result;
  }
  function render() {
    plan = updatePlan(prepared, studio.keymap, studio.behaviors || []);
    if (studio.connected && studio.readError && prepared) plan = { mode: 'firmware', reason: 'Live mapping comparison is unavailable. Apply firmware or retry reading the keyboard.', changes: [] };
    const activeLeft = studio.connected || assignments.left;
    for (const pill of halves.querySelectorAll('button')) {
      const side = pill.dataset.half, ready = side === 'left' ? activeLeft : assignments.right;
      const label = assignments[side] ? 'Bootloader ready' : side === 'left' && studio.connected ? (studio.ready ? 'Connected' : 'Connected · locked') : 'Unavailable';
      pill.classList.toggle('connected', !!ready); pill.querySelector('.half-state').textContent = label;
      pill.title = `${side === 'left' ? 'Left' : 'Right'} half: ${label}`;
      pill.setAttribute('aria-label', `${side === 'left' ? 'Left' : 'Right'} half: ${label}. Connection options`);
    }
    const waiting = busy || preparing || error;
    for (const [id, mode] of [['apply-mappings', 'mappings'], ['apply-firmware', 'firmware']]) {
      const button = area.querySelector('#' + id), connected = mode === 'mappings' ? studio.ready : activeLeft;
      const enabled = !waiting && plan.mode === mode && connected;
      button.setAttribute('aria-disabled', String(!enabled));
      button.querySelector('small').textContent = error || (busy ? 'Update in progress.' : preparing ? 'Checking profile…' : !plan.mode ? plan.reason : plan.mode !== mode ? (plan.mode === 'firmware' ? plan.reason : 'Only mapping changes are needed.') : !connected ? 'Connect or unlock the left half.' : plan.reason);
    }
  }
  async function prepare() {
    const profile = getProfile(); if (!profile || !token) return;
    const signature = JSON.stringify(profile); if (signature === lastProfile) return;
    lastProfile = signature; const current = ++generation; preparing = true; error = ''; render();
    try { const result = await api('/api/profile/prepare', { profile }); if (current === generation) prepared = result; }
    catch (e) { if (current === generation) { error = e.message; prepared = null; } }
    finally { if (current === generation) { preparing = false; render(); } }
  }
  function action(label, callback, disabled = false) {
    const button = document.createElement('button'); button.className = 'control-pill'; button.textContent = label; button.disabled = disabled;
    button.onclick = async () => { button.disabled = true; try { await callback(); } catch (e) { say(e.message); dialog.querySelector('.hardware-message').textContent = e.message; } finally { button.disabled = false; } };
    dialog.querySelector('.hardware-actions').append(button); return button;
  }
  const buildLog = dialog.querySelector('.build-log');
  let followLog = true, scrollingLog = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const atLogBottom = () => buildLog.scrollHeight - buildLog.clientHeight - buildLog.scrollTop < 8;
  const interruptLogScroll = () => {
    if (scrollingLog) buildLog.scrollTo({ top: buildLog.scrollTop, behavior: 'instant' });
    scrollingLog = false;
    followLog = false;
  };
  for (const event of ['wheel', 'touchstart', 'pointerdown']) {
    buildLog.addEventListener(event, interruptLogScroll, { passive: true });
  }
  buildLog.addEventListener('keydown', event => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) interruptLogScroll();
  });
  buildLog.addEventListener('scroll', () => {
    if (!scrollingLog) followLog = atLogBottom();
    buildLog.classList.toggle('has-history', buildLog.scrollTop > 0);
  });
  buildLog.addEventListener('scrollend', () => {
    scrollingLog = false;
    followLog = atLogBottom();
  });
  function updateBuildLog(text) {
    const wasHidden = buildLog.hidden, changed = buildLog.textContent !== text;
    buildLog.hidden = false;
    if (changed) buildLog.textContent = text;
    if ((followLog || wasHidden) && (changed || wasHidden)) {
      const smooth = !wasHidden && !reducedMotion.matches;
      scrollingLog = smooth && !atLogBottom();
      buildLog.scrollTo({ top: buildLog.scrollHeight, behavior: smooth ? 'smooth' : 'instant' });
    }
    buildLog.classList.toggle('has-history', buildLog.scrollTop > 0);
  }
  function showDialog(title, message, state = '') {
    dialog.dataset.state = state;
    const heading = dialog.querySelector('h2');
    heading.textContent = title;
    if (state === 'building' || state === 'success') heading.insertAdjacentHTML('afterbegin', icon(state === 'building' ? 'loader' : 'check'));
    dialog.querySelector('.close-hardware').textContent = state === 'success' ? 'Done' : 'Close'; dialog.querySelector('.hardware-message').textContent = message;
    dialog.querySelector('.hardware-actions').replaceChildren(); buildLog.hidden = true;
    if (!dialog.open) dialog.showModal();
  }
  async function connect() {
    if (!navigator.serial) throw Error('USB live updates require Chrome or Edge with Web Serial support.');
    if (connecting) return;
    connecting = true;
    busy = true; render(); say('Reading keyboard mappings…');
    try {
      if (!studio.connected) {
        const authorized = await navigator.serial.getPorts();
        const port = authorized.length === 1 ? authorized[0] : await navigator.serial.requestPort();
        await studio.connect(port);
      } else { await studio.refresh(); studio.readError = ''; }
      say(studio.readError ? `Left half connected. ${studio.readError}` : studio.ready ? 'Left half ready for updates.' : 'Unlock the left half to apply changes.');
      if (pendingFingerprint) {
        const check = updatePlan(prepared, studio.keymap, studio.behaviors);
        if (prepared && studio.keymap && !studio.readError && !check.mode && prepared.fingerprint === pendingFingerprint) {
          say('Firmware applied successfully.'); pendingFingerprint = null;
          showDialog('Firmware applied', 'Your keyboard mappings are verified. You’re ready to type.', 'success');
          return;
        }
        else {
          say('Update not verified.');
          showDialog('Update not verified', studio.readError || 'The keyboard mappings do not match the selected profile.');
          action('Retry verification', connect);
          return;
        }
      }
      dialog.close();
    } finally { connecting = false; busy = false; render(); }
  }
  function identify(side, after) {
    selectedSide = side;
    showDialog(after ? 'Double-tap RESET on the left half' : studio.connected && side === 'left' ? 'Left half connected' : `Connect ${side} half`, after ? 'Press the left half’s RESET button twice quickly. Then refresh and select its USB drive below.' : studio.connected && side === 'left' ? 'The left half is already connected over USB. Use Apply to update it.' : side === 'left' ? 'Connect the left half by USB for live updates. For firmware, put that half into bootloader mode and identify its drive below.' : 'The right half needs its own USB bootloader connection for firmware updates. Profile mappings are stored on the left half.');
    if (side === 'left' && !after) action(studio.connected ? 'Refresh keyboard mappings' : 'Connect over USB', connect);
    action('Refresh bootloader drives', async () => { await poll(); identify(side, after); });
    for (const device of devices) action(`This is the ${side} half: ${device.name}`, async () => {
      if (Object.entries(assignments).some(([other, id]) => other !== side && id === device.id)) throw Error('This drive is already assigned to the other half.');
      assignments[side] = device.id; render(); say(`${side === 'left' ? 'Left' : 'Right'} bootloader identified.`); dialog.close(); if (after) after();
    });
    if (assignments[side]) action('Forget bootloader', () => { delete assignments[side]; render(); dialog.close(); });
    if (side === 'left' && studio.port) action('Disconnect USB', async () => { await studio.disconnect(); dialog.close(); });
  }
  halves.addEventListener('click', e => { const pill = e.target.closest('[data-half]'); if (pill && !busy) identify(pill.dataset.half); });
  function firmwareProgress() {
    const ready = job?.state === 'ready', failed = job?.state === 'failed';
    waitingForBootloader = ready;
    if (ready && bootloaderBaseline === null) bootloaderBaseline = new Set(devices.map(d => d.id));
    showDialog(failed ? 'Build failed' : ready ? (assignments.left ? 'Ready to flash' : 'Double-tap RESET on the left half') : 'Building firmware…',
      failed ? job.error : ready ? (assignments.left ? 'Click Flash left half to install your profile.' : 'Press the left half’s RESET button twice quickly. Waiting for its USB drive…') : 'This may take a few minutes.',
      !ready && !failed ? 'building' : '');
    updateBuildLog(job?.log || '');
    if (job?.state === 'ready') {
      if (!assignments.left) {
        // Pre-existing or ambiguous drives need an explicit choice; never guess a half.
        for (const device of devices.filter(d => d.id !== assignments.right)) {
          action(`Use ${device.name} as the left half`, () => {
            assignments.left = device.id; render(); firmwareProgress();
          });
        }
        return;
      }
      action('Flash left half', async () => {
        waitingForBootloader = false;
        busy = true; render(); showDialog('Flashing firmware…', 'Keep the keyboard plugged in.', 'building'); await studio.disconnect();
        try { job = await api('/api/firmware/flash', { job: job.id, device: assignments.left }); pendingFingerprint = job.fingerprint; delete assignments.left;
          const unconfirmed = job.state === 'awaiting_verification';
          showDialog(unconfirmed ? 'Verify firmware update' : 'Transfer complete',
            unconfirmed ? 'The USB drive stopped responding after the file was written. Wait for the keyboard to restart, then verify the update.' : 'Wait for the keyboard to restart, then verify the update.',
            unconfirmed ? '' : 'success');
          action('Verify update', connect);
          say(unconfirmed ? 'Transfer awaiting verification.' : 'Firmware transferred. Verification pending.');
        } catch (e) {
          say(e.message); showDialog('Transfer failed', e.message);
          action('Try again', firmwareProgress);
        } finally { busy = false; render(); }
      }, !assignments.left);
    }
  }
  area.querySelector('#apply-mappings').onclick = async e => {
    if (e.currentTarget.getAttribute('aria-disabled') === 'true') return;
    menu.close(true); busy = true; render(); say('Applying mappings…');
    try { await studio.apply(plan.changes); say('Mappings saved to keyboard.'); }
    catch (e) { say(e.message); }
    finally { busy = false; render(); }
  };
  area.querySelector('#apply-firmware').onclick = async e => {
    if (e.currentTarget.getAttribute('aria-disabled') === 'true') return;
    menu.close(true); busy = true; render(); say('Building firmware…');
    bootloaderBaseline = new Set(devices.map(d => d.id)); bootloaderView = '';
    followLog = true;
    showDialog('Building firmware…', 'This may take a few minutes.', 'building');
    updateBuildLog('Preparing build…');
    try { job = await api('/api/firmware/build', { profile: structuredClone(getProfile()) }); firmwareProgress(); }
    catch (e) { say(e.message); showDialog('Build failed', e.message); }
    finally { busy = false; render(); }
  };
  async function poll() {
    try {
      const hardware = await api('/api/hardware'); token = hardware.token; devices = hardware.devices;
      for (const side of ['left', 'right']) if (!devices.some(d => d.id === assignments[side])) delete assignments[side];
      if (hardware.job && (!job || job.id === hardware.job.id)) {
        const previous = job?.state; job = hardware.job;
        if (job.state === 'building' || job.state === 'flashing') busy = true;
        else if (previous === 'building' || previous === 'flashing') busy = false;
        if (job.state !== previous && ['ready', 'failed'].includes(job.state)) { say(job.state === 'ready' ? 'Firmware ready. Open Apply to continue.' : job.error); if (dialog.open) firmwareProgress(); }
        if (dialog.open && job.state === 'building') updateBuildLog(job.log);
      }
      if (waitingForBootloader && dialog.open && job?.state === 'ready') {
        const candidates = devices.filter(d => !bootloaderBaseline?.has(d.id) && d.id !== assignments.right);
        if (!assignments.left && candidates.length === 1 && devices.filter(d => d.id !== assignments.right).length === 1) {
          assignments.left = candidates[0].id;
          say('Left bootloader detected. Ready to flash.');
        }
        const view = JSON.stringify([devices.map(d => d.id), assignments.left]);
        if (view !== bootloaderView) { bootloaderView = view; firmwareProgress(); }
      }
      if (error === 'Local server unavailable. Retrying automatically.') { error = ''; lastProfile = ''; }
      await prepare(); render();
    } catch (e) { token = null; assignments = {}; error = 'Local server unavailable. Retrying automatically.'; render(); }
  }
  // A completed build stays accessible without starting another build.
  area.querySelector('#apply-menu-button').addEventListener('click', () => { if (job?.state === 'ready' && job.fingerprint === prepared?.fingerprint) { menu.close(); firmwareProgress(); } });
  document.addEventListener('profile-changed', prepare);
  navigator.serial?.addEventListener('disconnect', e => { if (e.target === studio.port || e.port === studio.port) studio.disconnect(); });
  poll(); setInterval(poll, 2500);
  // Reconnect only previously authorized ports, never open a permission picker automatically.
  if (navigator.serial) navigator.serial.getPorts().then(async ports => {
    if (ports.length === 1 && !connecting && !studio.connected) { try { await connect(); } catch (e) { say(e.message); } }
  }).catch(e => say(e.message));
}
