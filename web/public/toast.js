const region = document.createElement('div');
region.id = 'toast-region';
region.setAttribute('role', 'status');
region.setAttribute('aria-live', 'polite');
region.setAttribute('aria-atomic', 'true');
document.body.append(region);
let timer;
export function toast(message, kind = '') {
  clearTimeout(timer);
  region.replaceChildren();
  if (!message) return;
  const item = document.createElement('div');
  item.className = `toast ${kind}`;
  item.textContent = message;
  region.append(item);
  timer = setTimeout(() => item.remove(), kind === 'error' ? 6000 : 3500);
}
