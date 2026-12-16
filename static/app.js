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

  // Apps page: filter by search text and category, and sort, without reloading.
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

  const sorters = {
    added: (a, b) => b.dataset.added.localeCompare(a.dataset.added),
    stars: (a, b) => Number(b.dataset.stars) - Number(a.dataset.stars),
    updated: (a, b) => b.dataset.updated.localeCompare(a.dataset.updated),
    pick: (a, b) => (b.dataset.pick ? 1 : 0) - (a.dataset.pick ? 1 : 0) || b.dataset.added.localeCompare(a.dataset.added),
  };
  const list = box.querySelector('.grid');
  document.querySelectorAll('[data-sort]').forEach((btn) => btn.addEventListener('click', () => {
    document.querySelectorAll('[data-sort]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    [...cards].sort(sorters[btn.dataset.sort]).forEach((c) => list?.append(c));
  }));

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
