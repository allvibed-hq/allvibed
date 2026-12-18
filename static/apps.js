// Apps page: search (what it does | what it replaces), sidebar filters, sort, Lines | Cards.
// The page already lists every app without this script; this adds the controls.
(() => {
  const dataEl = document.getElementById('apps-data');
  if (!dataEl) return;
  const DATA = JSON.parse(dataEl.textContent);
  const APPS = DATA.apps;
  const TODAY = new Date(`${DATA.today}T12:00:00Z`);
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  // Show the controls that need this script, hide the plain links that stand in for them.
  $$('[data-js]').forEach((el) => { el.hidden = false; });
  $$('[data-nojs]').forEach((el) => { el.hidden = true; });
  $('.av-mode').hidden = false;
  $('#try').hidden = false;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');
  const days = (d) => (d ? Math.round((TODAY - new Date(d)) / 864e5) : null);
  const ago = (d) => {
    const n = days(d);
    if (n === null) return 'Update date not checked';
    if (n <= 0) return 'Updated today';
    if (n === 1) return 'Updated yesterday';
    if (n < 45) return `Updated ${n} days ago`;
    const m = Math.round(n / 30.4);
    if (m < 12) return `Updated ${m} month${m > 1 ? 's' : ''} ago`;
    const y = Math.floor(n / 365);
    return `Updated ${y} year${y > 1 ? 's' : ''} ago`;
  };
  const icon = (paths, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
  const CATS = Object.keys(DATA.cats);

  APPS.forEach((a, i) => { a.order = i; });

  const SORTS = { recent: 'Recently added', updated: 'Recently updated', stars: 'Most stars', picks: 'Picks first', az: 'A to Z' };
  const D = { mode: 'what', q: '', cat: 'all', shelf: 'both', setup: 9, upd: 12, sort: 'recent', pick: false };
  const state = { ...D, runs: new Set(), fun: new Set(), view: 'lines' };
  const VKEY = 'allvibed.apps.view';
  try { const v = localStorage.getItem(VKEY); if (v === 'lines' || v === 'cards') state.view = v; } catch { /* not saved */ }
  const params = new URLSearchParams(location.search);
  if (params.get('q')) state.q = params.get('q').slice(0, 100);
  if (params.get('replaces')) { state.mode = 'rep'; state.q = params.get('replaces').slice(0, 100); }
  if (params.get('c') && CATS.includes(params.get('c'))) state.cat = params.get('c');

  // Search. "What it does" matches every word (with simple plurals); "What it replaces" matches product names.
  const STOP = new Set('a an the and or of for to in on my me i it that with something some app apps tool thing want need needs lets let which who can'.split(' '));
  const stem = (t) => t.replace(/(ies)$/, 'y').replace(/(ing|es|s)$/, '');
  const terms = (q) => q.toLowerCase().split(/[^a-z0-9+#.-]+/).filter((t) => t && !STOP.has(t)).map(stem).filter((t) => t.length > 1);
  const hay = (a) => (a._h ||= [a.n, a.o, a.w, a.v, DATA.cats[a.c], a.f, a.r.join(' '), a.rep.join(' ')].join(' ').toLowerCase());
  const SYN = { terminal: ['cli', 'tui'], cli: ['terminal'], game: ['roguelike', 'adventure', 'arcade'], bill: ['split', 'expense'], note: ['markdown'], read: ['speed-read', 'aloud'] };
  const matchQ = (a) => {
    const q = state.q.trim();
    if (!q) return true;
    if (state.mode === 'rep') { const ql = q.toLowerCase(); return a.rep.some((r) => r.toLowerCase().includes(ql)); }
    return terms(q).every((t) => hay(a).includes(t) || (SYN[t] || []).some((s) => hay(a).includes(s)));
  };
  const match = (a, skipCat) => {
    if (!matchQ(a)) return false;
    if (!skipCat && state.cat !== 'all' && a.c !== state.cat) return false;
    if (state.shelf === 'useful' && a.f) return false;
    if (state.shelf === 'fun' && !a.f) return false;
    if (state.runs.size && ![...state.runs].some((r) => a.r.includes(r))) return false;
    if (a.e > state.setup) return false;
    if (state.upd < 12) { const n = days(a.l); if (n === null || n > state.upd * 30.5) return false; }
    if (state.pick && !a.p) return false;
    if (state.fun.size && !state.fun.has(a.f)) return false;
    return true;
  };
  const sorted = (list) => {
    const l = list.slice();
    const s = state.sort;
    if (s === 'recent') l.sort((a, b) => a.order - b.order);
    if (s === 'updated') l.sort((a, b) => (days(a.l) ?? 1e9) - (days(b.l) ?? 1e9) || a.order - b.order);
    if (s === 'stars') l.sort((a, b) => b.st - a.st || a.order - b.order);
    if (s === 'picks') l.sort((a, b) => b.p - a.p || a.order - b.order);
    if (s === 'az') l.sort((a, b) => a.n.localeCompare(b.n, 'en', { sensitivity: 'base' }));
    return l;
  };
  const activeCount = () => (state.q.trim() ? 1 : 0) + (state.cat !== 'all' ? 1 : 0) + (state.shelf !== 'both' ? 1 : 0) + state.runs.size
    + (state.setup < 9 ? 1 : 0) + (state.upd < 12 ? 1 : 0) + (state.pick ? 1 : 0) + state.fun.size;

  const tags = (a) => {
    const t = [a.p ? '<span class="tag tag-pick">allvibed pick</span>' : '<span class="tag tag-new" title="Passed the automatic checks. Not reviewed by a person yet.">New, not reviewed</span>'];
    if (a.f) t.push(`<span class="tag tag-fun">${esc(a.f)}</span>`);
    const q = state.q.trim().toLowerCase();
    if (state.mode === 'rep' && q && a.rep.length) t.push(`<span class="tag tag-rep">Replaces ${esc(a.rep.find((r) => r.toLowerCase().includes(q)) || a.rep[0])}</span>`);
    return t;
  };
  const initial = (a) => esc([...a.n.replace(/^gh-/, '')][0].toUpperCase());
  const vibe = (a) => (a.v ? `<p class="vline"><b>THE VIBE</b>${esc(a.v)}</p>` : '');
  const setup = (a) => (a.sl ? `Setup: ${esc(a.sl)}` : 'Setup not checked yet');
  const href = (a) => `/p/${encodeURIComponent(a.s)}/`;

  const line = (a) => {
    const th = a.img ? `<span class="av-thumb"><img src="${esc(a.img)}" alt="" loading="lazy" width="64" height="64"></span>` : `<span class="av-thumb" aria-hidden="true">${initial(a)}</span>`;
    return `<li class="av-line">${th}<div><div class="av-nl"><a class="av-name" href="${href(a)}">${esc(a.n)}</a><span class="av-owner">by ${esc(a.o)}</span>${tags(a).join('')}</div>`
      + `<p class="av-what">${esc(a.w)}</p>${vibe(a)}</div>`
      + `<div class="av-facts"><div class="st">★ ${fmt(a.st)}</div><div>${esc(ago(a.l))}</div><div>${setup(a)}</div>`
      + `${a.r.length ? `<div class="av-plats" aria-label="Runs on">${a.r.map((r) => `<span>${esc(r)}</span>`).join('')}</div>` : ''}</div></li>`;
  };
  const card = (a) => {
    const ci = Math.max(CATS.indexOf(a.c), 0);
    const shot = a.img
      ? `<img src="${esc(a.img)}" alt="" loading="lazy">`
      : `<div class="av-ph c${ci % 4}" aria-hidden="true"><span class="ini">${initial(a)}</span></div>`;
    const meta = [`★ ${fmt(a.st)}`, ago(a.l), a.sl ? `Setup: ${a.sl}` : ''].filter(Boolean).map((m) => `<span>${esc(m)}</span>`).join(' · ');
    const t = tags(a);
    a.r.slice(0, 2).forEach((r) => t.push(`<span class="tag tag-plat">${esc(r)}</span>`));
    return `<li class="av-card"><div class="av-shot">${shot}</div><div class="av-body"><h3><a href="${href(a)}">${esc(a.n)}</a></h3>`
      + `<p class="av-cwhat">${esc(a.w)}</p>${vibe(a)}<div class="av-meta">${meta}</div><div class="av-tags">${t.join('')}</div></div></li>`;
  };

  // "Showing ..." sentence; each part is a button that removes that filter.
  const joinOr = (l) => (l.length < 3 ? l.join(' or ') : `${l.slice(0, -1).join(', ')} or ${l[l.length - 1]}`);
  const X = '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
  const fpill = (txt, k, v) => `<button class="av-fpill" type="button" data-rk="${esc(k)}" data-rv="${esc(v)}" aria-label="Remove filter: ${esc(txt)}">${esc(txt)}${X}</button>`;
  const renderShowing = () => {
    const parts = [];
    if (state.pick) parts.push(fpill("editor's picks only", 'pick', ''));
    if (state.cat !== 'all') parts.push(fpill(DATA.cats[state.cat], 'cat', ''));
    if (state.shelf !== 'both') parts.push(fpill(state.shelf === 'useful' ? 'gets things done' : 'just for fun', 'shelf', ''));
    if (state.runs.size) parts.push(`runs on ${joinOr([...state.runs].map((r) => fpill(r, 'runs', r)))}`);
    if (state.setup < 9) parts.push(fpill(state.setup === 1 ? 'easy setup' : 'easy or medium setup', 'setup', ''));
    if (state.upd < 12) parts.push(fpill(`updated in the last ${state.upd} month${state.upd > 1 ? 's' : ''}`, 'upd', ''));
    if (state.fun.size) parts.push(joinOr([...state.fun].map((f) => fpill(f, 'fun', f))));
    const q = state.q.trim();
    if (q) parts.push(`${state.mode === 'rep' ? 'apps that replace ' : 'matching '}${fpill(`“${q}”`, 'q', '')}`);
    const el = $('#showing');
    el.hidden = !parts.length;
    el.innerHTML = parts.length ? `Showing ${parts.join(', ')}. <button class="av-link" type="button" data-reset>Clear all</button>` : '';
  };
  const emptyMsg = () => {
    const q = state.q.trim();
    const head = state.mode === 'rep' && q ? `No open alternative to “${esc(q)}” here yet.` : 'No apps match that yet.';
    return `<div class="av-empty"><p>${head}</p><small>Try fewer filters, or <a href="/submit/">suggest an app</a> you know. Someone may build it.</small></div>`;
  };

  const render = () => {
    const list = sorted(APPS.filter((a) => match(a)));
    const p = list.filter((a) => a.p).length;
    $('#count').innerHTML = list.length === 1 ? `1 app${p ? ', <em>an allvibed pick</em>' : ''}`
      : `${list.length} apps${list.length ? (p ? `, <em>${p === list.length ? 'all' : p} of them allvibed picks</em>` : ', <em>none of them picks yet</em>') : ''}`;
    const cards = state.view === 'cards';
    $('#results').innerHTML = list.length ? `<ol class="${cards ? 'av-cards' : 'av-lines'}">${list.map(cards ? card : line).join('')}</ol>` : emptyMsg();
    renderShowing();

    const base = APPS.filter((a) => match(a, true));
    $$('[data-cat-n]').forEach((el) => {
      const c = el.dataset.catN;
      const n = c === 'all' ? base.length : base.filter((a) => a.c === c).length;
      el.textContent = n;
      el.closest('button').classList.toggle('zero', !n);
    });
    $$('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === state.cat)));
    $$('[data-shelf]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shelf === state.shelf)));
    $$('[data-run]').forEach((b) => b.setAttribute('aria-pressed', String(state.runs.has(b.dataset.run))));
    $$('[data-setup]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.setup) === state.setup)));
    $$('[data-fun]').forEach((b) => b.setAttribute('aria-pressed', String(state.fun.has(b.dataset.fun))));
    $$('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', String(state.pick)));
    $('#pickn').textContent = base.filter((a) => a.p).length;
    $$('.av-pills [data-sort]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sort === state.sort)));
    $$('#sortmenu [data-sort]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.sort === state.sort)));
    $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
    $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
    $('#field').classList.toggle('rep', state.mode === 'rep');
    $('#sortlbl').textContent = SORTS[state.sort];
    $('#upd').value = state.upd;
    $('#updval').textContent = state.upd >= 12 ? 'Any time' : `Updated in the last ${state.upd} month${state.upd > 1 ? 's' : ''}`;
    const n = activeCount();
    $('#fabn').textContent = n ? String(n) : '';
    $('#done').textContent = `Show ${list.length} app${list.length === 1 ? '' : 's'}`;
    $('#clear').classList.toggle('on', Boolean(state.q));
  };

  const q = $('#q');
  const drawTry = () => {
    const words = DATA.try[state.mode];
    $('#try').innerHTML = `<b>Try:</b>${words.map((w, i) => `<button type="button" class="x${i + 1}" data-try="${esc(w)}">${esc(w)}</button>`).join('')}`;
    q.placeholder = state.mode === 'rep' ? 'A paid app, like Splitwise or Postman' : `Search ${APPS.length} apps by what you need`;
  };
  q.value = state.q;
  drawTry();

  // Events
  $('#field').addEventListener('submit', (e) => e.preventDefault());
  q.addEventListener('input', () => { state.q = q.value; render(); });
  $('#clear').addEventListener('click', () => { state.q = ''; q.value = ''; render(); q.focus(); });
  $('#try').addEventListener('click', (e) => { const b = e.target.closest('[data-try]'); if (!b) return; state.q = b.dataset.try; q.value = state.q; render(); });
  $$('[data-mode]').forEach((b) => b.addEventListener('click', () => { state.mode = b.dataset.mode; drawTry(); render(); q.focus(); }));
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.cat) state.cat = t.dataset.cat;
    else if (t.dataset.shelf) state.shelf = t.dataset.shelf;
    else if (t.dataset.run) { state.runs.has(t.dataset.run) ? state.runs.delete(t.dataset.run) : state.runs.add(t.dataset.run); }
    else if (t.dataset.setup) state.setup = Number(t.dataset.setup);
    else if (t.dataset.fun) { state.fun.has(t.dataset.fun) ? state.fun.delete(t.dataset.fun) : state.fun.add(t.dataset.fun); }
    else if ('pick' in t.dataset) state.pick = !state.pick;
    else if (t.dataset.sort) { state.sort = t.dataset.sort; closeMenu(); }
    else if (t.dataset.view) { state.view = t.dataset.view; try { localStorage.setItem(VKEY, state.view); } catch { /* not saved */ } }
    else if (t.dataset.rk) {
      const k = t.dataset.rk;
      if (k === 'q') { state.q = ''; q.value = ''; } else if (k === 'runs' || k === 'fun') state[k].delete(t.dataset.rv);
      else if (k === 'pick') state.pick = false; else state[k] = D[k];
      $('#count').focus();
    } else if ('reset' in t.dataset || t.id === 'reset') { Object.assign(state, { ...D, mode: state.mode, sort: state.sort }); state.runs.clear(); state.fun.clear(); q.value = ''; }
    else return;
    render();
  });
  $('#upd').addEventListener('input', (e) => { state.upd = Number(e.target.value); render(); });

  // Sort menu
  const btn = $('#sortbtn');
  const menu = $('#sortmenu');
  function closeMenu() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
  btn.addEventListener('click', (e) => { e.stopPropagation(); const open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open) menu.querySelector('[aria-checked="true"]')?.focus(); });
  document.addEventListener('click', (e) => { if (!menu.hidden && !e.target.closest('.av-sort')) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!menu.hidden) { closeMenu(); btn.focus(); } if (side.classList.contains('open')) closeSheet(); } });

  // Phone: the filters open as a bottom sheet
  const side = $('#side');
  const fab = $('#fab');
  const scrim = $('#scrim');
  const openSheet = () => { side.classList.add('open'); scrim.classList.add('open'); fab.setAttribute('aria-expanded', 'true'); side.focus(); };
  function closeSheet() { side.classList.remove('open'); scrim.classList.remove('open'); fab.setAttribute('aria-expanded', 'false'); fab.focus(); }
  fab.addEventListener('click', openSheet);
  scrim.addEventListener('click', closeSheet);
  $('#done').addEventListener('click', closeSheet);

  render();
})();
