(() => {
  let theme = new URLSearchParams(location.search).get('theme');
  try {
    theme ??= localStorage.getItem('koch-farben');
  } catch {}
  if (['hell', 'dunkel'].includes(theme)) document.documentElement.dataset.theme = theme;
})();
