// Small progressive enhancements. The site works without this file.
(() => {
  const params = new URLSearchParams(location.search);

  // Thanks page: show the right message.
  const thanks = document.querySelector('[data-thanks]');
  if (thanks) {
    const kind = params.get('s') === 'submitted' ? 'submitted' : 'subscribed';
    thanks.querySelectorAll('[data-for]').forEach((el) => { el.hidden = el.dataset.for !== kind; });
  }

  // Error page: show the reason the server gave (as text, never HTML).
  const reason = document.getElementById('oops-reason');
  if (reason && params.get('reason')) reason.textContent = params.get('reason').slice(0, 200);

  // Home page: filter by search text and category without reloading.
  const box = document.querySelector('[data-filterable]');
  if (!box) return;
  const input = document.getElementById('q');
  const cards = [...box.querySelectorAll('.card')];
  const none = document.getElementById('no-results');
  const nav = document.querySelector('#browse .cat-nav');
  let category = '';

  const apply = () => {
    const words = (input.value || '').toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const c of cards) {
      const ok = (!category || c.dataset.category === category) && words.every((w) => c.dataset.search.includes(w));
      c.hidden = !ok;
      if (ok) shown++;
    }
    if (none) none.hidden = shown > 0;
  };

  input?.addEventListener('input', apply);
  nav?.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-filter]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    category = a.dataset.filter;
    nav.querySelectorAll('a').forEach((x) => (x === a ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')));
    apply();
  });
})();
