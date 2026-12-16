// Runs before the page paints, so a saved light or dark choice never flashes.
// Without a saved choice the site follows the device's setting.
(() => {
  try {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
  } catch { /* storage blocked: follow the device */ }
})();
