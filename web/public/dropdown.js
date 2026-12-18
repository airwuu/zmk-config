// Shared disclosure behavior for action menus and panels containing form controls.
export function dropdown(trigger, panel, { menu = false } = {}) {
  panel.classList.add('dropdown-panel');
  trigger.setAttribute('aria-controls', panel.id);
  trigger.setAttribute('aria-expanded', 'false');
  if (menu) { trigger.setAttribute('aria-haspopup', 'menu'); panel.setAttribute('role', 'menu'); }
  const items = () => [...panel.querySelectorAll(menu ? '[role=menuitem]' : 'button:not(:disabled), select, input')];
  const close = (focus = false) => {
    panel.hidden = true; trigger.setAttribute('aria-expanded', 'false');
    if (focus) trigger.focus();
  };
  const open = () => {
    document.dispatchEvent(new CustomEvent('dropdown-open', { detail: panel }));
    panel.hidden = false; trigger.setAttribute('aria-expanded', 'true');
    items()[0]?.focus();
  };
  trigger.addEventListener('click', () => panel.hidden ? open() : close(true));
  trigger.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); open(); } });
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    if (menu && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault(); const all = items(), index = all.indexOf(document.activeElement);
      all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (index + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
    }
  });
  document.addEventListener('dropdown-open', e => { if (e.detail !== panel) close(); });
  document.addEventListener('pointerdown', e => { if (!panel.contains(e.target) && !trigger.contains(e.target)) close(); });
  document.addEventListener('focusin', e => { if (!panel.hidden && !panel.contains(e.target) && !trigger.contains(e.target)) close(); });
  return { open, close };
}
