// Small progressive enhancements. The site works without this file.
(() => {
  const params = new URLSearchParams(location.search);
  const root = document.documentElement;

  // Light or dark: the button flips whatever is showing now and remembers it.
  document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
    const current = root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* not saved, still switched */ }
  });

  // Thanks page: show the right message.
  const thanks = document.querySelector('[data-thanks]');
  if (thanks) {
    const kind = params.get('s') === 'submitted' ? 'submitted' : 'subscribed';
    thanks.querySelectorAll('[data-for]').forEach((el) => { el.hidden = el.dataset.for !== kind; });
  }

  // Error page: show the reason the server gave (as text, never HTML).
  const reason = document.getElementById('oops-reason');
  if (reason && params.get('reason')) reason.textContent = params.get('reason').slice(0, 200);

})();
