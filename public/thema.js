const KEY = 'koch-farben';
const device = matchMedia('(prefers-color-scheme: dark)');

export function chosen() {
  const theme = document.documentElement.dataset.theme;
  return ['hell', 'dunkel'].includes(theme) ? theme : 'auto';
}

export const isDark = () => (chosen() === 'auto' ? device.matches : chosen() === 'dunkel');

export function choose(theme) {
  try {
    if (theme === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {}
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  dispatchEvent(new Event('farben'));
}

export const flip = () => choose(isDark() === device.matches ? (isDark() ? 'hell' : 'dunkel') : 'auto');
device.addEventListener('change', () => dispatchEvent(new Event('farben')));
