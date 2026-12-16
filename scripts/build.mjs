// Builds the static site into dist/.
// INCLUDE_DRAFTS=1 also shows draft listings (for previews and local work).
import { mkdirSync, rmSync, writeFileSync, cpSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import {
  ROOT, SITE, CATEGORIES, BUILT, SETUP, TAG_LABELS, OSI_LICENSES, DAY_MS,
  loadListings, loadStats, validateListing, visibility, parseRepo,
} from './lib.mjs';

const OUT = join(ROOT, 'dist');
const includeDrafts = process.env.INCLUDE_DRAFTS === '1';
const turnstileKey = process.env.TURNSTILE_SITE_KEY || '';
const now = process.env.BUILD_TIME ? new Date(process.env.BUILD_TIME) : new Date();

// ---------- tiny HTML templating with escaping ----------
const RAW = Symbol('raw');
const raw = (s) => ({ [RAW]: String(s) });
const esc = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const render = (v) => {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(render).join('');
  if (typeof v === 'object' && RAW in v) return v[RAW];
  return esc(v);
};
const html = (strings, ...vals) => raw(strings.reduce((acc, s, i) => acc + s + (i < vals.length ? render(vals[i]) : ''), ''));

// ---------- data ----------
const stats = loadStats();
const all = loadListings();
let invalid = 0;
for (const item of all) {
  const { errors } = validateListing(item, item.slug);
  if (errors.length) {
    invalid++;
    console.error(`✗ ${item.slug}: ${errors.join('; ')}`);
  }
}
if (invalid) {
  console.error(`\n${invalid} listing(s) have errors. Run "npm run validate" for details.`);
  process.exit(1);
}

const items = all
  .map((item) => ({ ...item, stats: stats[item.slug] || {} }))
  .filter((item) => {
    const v = visibility(item, item.stats, { includeDrafts });
    if (!v.show && item.status !== 'draft') console.log(`· hiding ${item.slug}: ${v.reason}`);
    return v.show;
  })
  .sort((a, b) => b.added.localeCompare(a.added) || a.name.localeCompare(b.name));

const catBySlug = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c]));
const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c.slug, items.filter((i) => i.category === c.slug)]));
const picks = items.filter((i) => i.editors_pick);

// ---------- formatting ----------
const fmtNum = (n) => (n == null ? '–' : n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));
const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
function ago(d) {
  if (!d) return 'unknown';
  const days = Math.floor((now - new Date(d)) / DAY_MS);
  if (days < 1) return 'today';
  if (days < 2) return 'yesterday';
  if (days < 31) return `${days} days ago`;
  const months = Math.floor(days / 30.4);
  if (months < 12) return `${months} month${months > 1 ? 's' : ''} ago`;
  const years = Math.floor(days / 365);
  return `${years} year${years > 1 ? 's' : ''} ago`;
}
const isUnmaintained = (i) => i.stats.archived || (i.stats.last_commit && now - new Date(i.stats.last_commit) > 365 * DAY_MS);
const hostLabel = (url) => ({ 'github.com': 'GitHub', 'gitlab.com': 'GitLab', 'codeberg.org': 'Codeberg' }[parseRepo(url)?.host] || 'Repo');
const licenseLabel = (l) => (!l || l === 'NOASSERTION' ? 'License unclear' : l);
const tagList = (i) => [...(i.tags?.platform || []), ...(i.tags?.built_with || []), ...(i.tags?.needs || [])];

// ---------- components ----------
const icons = {
  star: raw('<svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14"><path fill="currentColor" d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.75.75 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/></svg>'),
  arrow: raw('<svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12"><path d="M5 3h8v8M13 3 3 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'),
};

function card(i) {
  const cat = catBySlug[i.category];
  const search = [i.name, i.tagline, i.vibe, cat.name, ...tagList(i).map((t) => TAG_LABELS[t] || t)].join(' ').toLowerCase();
  return html`
<article class="card" data-category="${i.category}" data-search="${search}">
  <p class="vibe"><span class="vibe-label">The vibe</span> ${i.vibe}</p>
  <h3 class="card-title"><a href="/p/${i.slug}/">${i.name}</a></h3>
  <p class="tagline">${i.tagline}</p>
  <ul class="meta" aria-label="Project facts">
    <li title="Stars">${icons.star} ${fmtNum(i.stats.stars)}</li>
    <li title="Last commit ${i.stats.last_commit ? fmtDate(i.stats.last_commit) : 'unknown'}">Updated ${ago(i.stats.last_commit)}</li>
    <li>${licenseLabel(i.stats.license)}</li>
    <li>Setup: ${SETUP[i.setup]}</li>
  </ul>
  <div class="chips">
    <a class="chip chip-cat" href="/c/${cat.slug}/">${cat.name}</a>
    <span class="chip" title="${BUILT[i.built].help}">${BUILT[i.built].label}</span>
    ${i.editors_pick ? html`<span class="chip chip-pick">Editor's pick</span>` : ''}
    ${isUnmaintained(i) ? html`<span class="chip chip-warn">Unmaintained</span>` : ''}
    ${i.status === 'draft' ? html`<span class="chip chip-draft" title="Not public yet: waiting for the author's yes">Draft</span>` : ''}
  </div>
  <p class="card-links">
    <a href="${i.repo}" rel="noopener" target="_blank">${hostLabel(i.repo)} ${icons.arrow}</a>
    ${i.demo ? html`<a href="${i.demo}" rel="noopener" target="_blank">Demo ${icons.arrow}</a>` : ''}
  </p>
</article>`;
}

const grid = (list, empty = 'Nothing here yet.') =>
  list.length ? html`<div class="grid">${list.map(card)}</div>` : html`<p class="empty">${empty} <a href="/submit/">Submit a project</a>.</p>`;

function signup(where) {
  return html`
<form class="signup" method="post" action="/api/subscribe">
  <label for="email-${where}">Get the new tools every week</label>
  <div class="signup-row">
    <input id="email-${where}" type="email" name="email" required autocomplete="email" placeholder="you@example.com">
    <input type="hidden" name="source" value="${where}">
    <div class="hp" aria-hidden="true"><label>Leave this empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
    <button type="submit">Subscribe</button>
  </div>
  ${turnstileKey ? html`<div class="cf-turnstile" data-sitekey="${turnstileKey}" data-size="flexible"></div>` : ''}
  <p class="fine">One email a week. Unsubscribe any time. <a href="/privacy/">Privacy</a>.</p>
</form>`;
}

function page({ title, description = SITE.promise, path, body, wide = false }) {
  const fullTitle = title ? `${title} · ${SITE.name}` : `${SITE.name}: useful open-source tools built with AI`;
  const nav = [
    ['/', 'Browse'], ['/new/', 'New'], ['/picks/', "Editor's picks"], ['/rules/', 'The rules'], ['/submit/', 'Submit'],
  ];
  return html`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${fullTitle}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${SITE.url}${path}">
<meta property="og:title" content="${fullTitle}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${SITE.url}${path}">
<meta property="og:site_name" content="${SITE.name}">
<meta name="theme-color" content="#16131f">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="New on allvibed" href="/feed.xml">
<link rel="stylesheet" href="/styles.css">
${includeDrafts ? html`<meta name="robots" content="noindex">` : ''}
${turnstileKey ? html`<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>` : ''}
<script src="/app.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${includeDrafts ? html`<div class="preview-bar">Preview build: draft listings are shown and are not public yet.</div>` : ''}
<header class="site-header">
  <div class="wrap header-row">
    <a class="logo" href="/" aria-label="allvibed home"><span class="logo-mark" aria-hidden="true">≋</span>allvibed</a>
    <nav aria-label="Main">
      ${nav.map(([href, label]) => html`<a href="${href}"${raw(path === href ? ' aria-current="page"' : '')}>${label}</a>`)}
    </nav>
  </div>
</header>
<main id="main" class="wrap${wide ? ' wide' : ''}">
${body}
</main>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <p class="logo small"><span class="logo-mark" aria-hidden="true">≋</span>allvibed</p>
      <p>${SITE.promise}</p>
      <p class="fine">Community-built and checked for the basics only. Read the code before you run it, especially anything that touches your accounts or data.</p>
    </div>
    <div>${signup('footer')}</div>
    <div class="footer-links">
      <a href="/about/">About</a>
      <a href="/rules/">The rules</a>
      <a href="/submit/">Submit a project</a>
      <a href="/feed.xml">RSS</a>
      <a href="/listings.json">Data (JSON)</a>
      <a href="${SITE.repo}" rel="noopener">Source on GitHub</a>
      <a href="/privacy/">Privacy</a>
    </div>
  </div>
</footer>
</body>
</html>`;
}

// ---------- pages ----------
const out = (path, content) => {
  const file = join(OUT, path.endsWith('/') ? `${path}index.html` : path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof content === 'object' && RAW in content ? content[RAW] : content);
};

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(join(ROOT, 'static'), OUT, { recursive: true });
if (existsSync(join(ROOT, 'listings', 'screenshots'))) cpSync(join(ROOT, 'listings', 'screenshots'), join(OUT, 'screenshots'), { recursive: true });

const categoryNav = (active) => html`
<nav class="cat-nav" aria-label="Categories">
  <a href="/" ${raw(active ? '' : 'aria-current="page"')} data-filter="">All <span>${items.length}</span></a>
  ${CATEGORIES.map((c) => html`<a href="/c/${c.slug}/" data-filter="${c.slug}"${raw(active === c.slug ? ' aria-current="page"' : '')}>${c.name} <span>${byCategory[c.slug].length}</span></a>`)}
</nav>`;

// Home
out('/', page({
  path: '/',
  body: html`
<section class="hero">
  <p class="eyebrow">A hand-picked directory</p>
  <h1>Useful tools that started with a feeling and were built with AI.</h1>
  <p class="lede">${SITE.promise} Every listing is open source, does one clear job and meets <a href="/rules/">six public rules</a>, so you can tell a useful vibe-coded project from AI slop.</p>
  ${signup('hero')}
</section>

${picks.length ? html`
<section class="section">
  <div class="section-head"><h2>Editor's picks</h2><a href="/picks/">All picks</a></div>
  ${grid(picks.slice(0, 3))}
</section>` : ''}

<section class="section">
  <div class="section-head"><h2>Recently added</h2><a href="/new/">Everything new</a></div>
  ${grid(items.slice(0, 6), 'The first listings are on their way.')}
</section>

<section class="section">
  <div class="section-head"><h2>Categories</h2></div>
  <div class="cat-grid">
    ${CATEGORIES.map((c) => html`
    <a class="cat-tile" href="/c/${c.slug}/">
      <span class="cat-icon" aria-hidden="true">${c.icon}</span>
      <strong>${c.name}</strong>
      <span>${c.blurb}</span>
      <span class="count">${byCategory[c.slug].length} ${byCategory[c.slug].length === 1 ? 'tool' : 'tools'}</span>
    </a>`)}
  </div>
</section>

<section class="section" id="browse">
  <div class="section-head"><h2>Browse everything</h2></div>
  <div class="filters">
    <label class="search"><span class="sr-only">Search</span><input type="search" id="q" placeholder="Search by name, job or tag" autocomplete="off"></label>
    ${categoryNav('')}
  </div>
  <div data-filterable>${grid(items, 'The first listings are on their way.')}</div>
  <p class="empty" id="no-results" hidden>No tools match that yet. <a href="/submit/">Know one? Submit it</a>.</p>
</section>`,
}));

// Category pages
for (const c of CATEGORIES) {
  out(`/c/${c.slug}/`, page({
    title: c.name,
    description: `${c.name}: ${c.blurb}. Open-source tools built with AI, hand-picked by allvibed.`,
    path: `/c/${c.slug}/`,
    body: html`
<section class="page-head">
  <p class="eyebrow"><a href="/">Browse</a> / Category</p>
  <h1><span aria-hidden="true">${c.icon}</span> ${c.name}</h1>
  <p class="lede">${c.blurb}.</p>
</section>
${categoryNav(c.slug)}
${grid(byCategory[c.slug], `No ${c.name.toLowerCase()} tools are listed yet.`)}`,
  }));
}

// New and picks
out('/new/', page({
  title: 'Recently added', path: '/new/',
  description: 'The newest open-source vibe-coded tools on allvibed.',
  body: html`<section class="page-head"><h1>Recently added</h1><p class="lede">The newest listings first. Get them by email every week, or follow the <a href="/feed.xml">RSS feed</a>.</p></section>${grid(items)}`,
}));
out('/picks/', page({
  title: "Editor's picks", path: '/picks/',
  description: 'Vibe-coded tools we think show the useful way to build with AI.',
  body: html`<section class="page-head"><h1>Editor's picks</h1><p class="lede">Projects that show what careful vibe coding looks like: a clear job, a README a stranger can follow and a maker who keeps it alive.</p></section>${grid(picks, 'No picks yet.')}`,
}));

// Listing pages
for (const i of items) {
  const cat = catBySlug[i.category];
  const s = i.stats;
  const scan = s.scan || {};
  const scanText = {
    passed: `Passed${scan.scanned_at ? ` on ${fmtDate(scan.scanned_at)}` : ''}: no leaked keys found by Gitleaks`,
    leaks: i.scan_reviewed ? `Passed after review${scan.scanned_at ? ` on ${fmtDate(scan.scanned_at)}` : ''}: Gitleaks flagged ${scan.findings}, and a curator checked them: ${i.scan_reviewed.note}` : 'Possible leaked keys found',
    error: 'Could not run the scan last time; it will run again tomorrow',
    'not-run': 'Not run yet',
  }[scan.status] || 'Not run yet';
  const badgeMd = `[![Listed on allvibed](${SITE.url}/badge.svg)](${SITE.url}/p/${i.slug}/)`;
  const fact = (label, value) => (value ? html`<div><dt>${label}</dt><dd>${value}</dd></div>` : '');
  const tagRow = (group) => (i.tags?.[group]?.length ? i.tags[group].map((t) => TAG_LABELS[t] || t).join(', ') : '');
  const unclear = s.license && !OSI_LICENSES.has(s.license);

  out(`/p/${i.slug}/`, page({
    title: i.name,
    description: `${i.tagline} ${i.vibe}`.slice(0, 300),
    path: `/p/${i.slug}/`,
    body: html`
<article class="listing">
  <p class="eyebrow"><a href="/">Browse</a> / <a href="/c/${cat.slug}/">${cat.name}</a></p>
  ${i.status === 'draft' ? html`<p class="notice">Draft: this listing is not public yet. It waits for the author's yes.</p>` : ''}
  <blockquote class="vibe-big"><span class="vibe-label">The vibe</span><p>${i.vibe}</p></blockquote>
  <h1>${i.name}</h1>
  <p class="lede">${i.tagline}</p>
  <p class="actions">
    <a class="button" href="${i.repo}" rel="noopener" target="_blank">View code on ${hostLabel(i.repo)} ${icons.arrow}</a>
    ${i.demo ? html`<a class="button ghost" href="${i.demo}" rel="noopener" target="_blank">Try the demo ${icons.arrow}</a>` : ''}
  </p>
  ${i.screenshots?.length ? html`<div class="shots">${i.screenshots.map((f) => html`<img src="/screenshots/${f}" alt="Screenshot of ${i.name}" loading="lazy">`)}</div>` : ''}
  <dl class="facts">
    ${fact('Stars', html`${icons.star} ${fmtNum(s.stars)}${s.forks != null ? html` · ${fmtNum(s.forks)} forks` : ''}`)}
    ${fact('Last commit', s.last_commit ? html`${ago(s.last_commit)} <span class="muted">(${fmtDate(s.last_commit)})</span>${isUnmaintained(i) ? html` <span class="chip chip-warn">Unmaintained</span>` : ''}` : 'Unknown')}
    ${fact('License', html`${licenseLabel(s.license)}${unclear ? html` <span class="muted">(check the repo)</span>` : ''}`)}
    ${fact('How it was built', html`${BUILT[i.built].label} <span class="muted">${BUILT[i.built].help}</span>`)}
    ${fact('Setup', SETUP[i.setup])}
    ${fact('Paid services', i.paid_services || 'None needed')}
    ${fact('Platform', tagRow('platform'))}
    ${fact('Built with', tagRow('built_with'))}
    ${fact('Needs', tagRow('needs'))}
    ${fact('Made by', i.author.url ? html`<a href="${i.author.url}" rel="noopener">${i.author.name}</a>` : i.author.name)}
    ${fact('Category', html`<a href="/c/${cat.slug}/">${cat.name}</a>`)}
    ${fact('Added', fmtDate(i.added))}
    ${fact('Secret scan', scanText)}
  </dl>
  <p class="notice">Community-built and checked for the basics only. Read the code before you run it, especially anything that touches your accounts or data.</p>
  <details class="badge-box">
    <summary>Made this? Add the badge to your README</summary>
    <p><img src="/badge.svg" alt="Listed on allvibed" width="128" height="20"></p>
    <pre><code>${badgeMd}</code></pre>
  </details>
  <p class="fine"><a href="${SITE.repo}/issues/new?title=${encodeURIComponent(`Problem with listing: ${i.name}`)}&labels=listing-report" rel="noopener">Report a problem with this listing</a> · <a href="${SITE.repo}/blob/main/listings/${i.slug}.yml" rel="noopener">Edit this listing</a></p>
</article>`,
  }));
}

// Rules
out('/rules/', page({
  title: 'The rules', path: '/rules/',
  description: 'Six rules for building useful software with AI. Every allvibed listing meets all six.',
  body: html`
<section class="page-head">
  <p class="eyebrow">Build it the useful way</p>
  <h1>The six rules</h1>
  <p class="lede">A project is listed only when it meets all six. They are written for builders to follow before they write any code, not just for us to check.</p>
</section>
<ol class="rules">
  <li><strong>Open source.</strong> It's a public repository on GitHub, GitLab or Codeberg with an OSI-approved license.</li>
  <li><strong>Vibe-coded.</strong> It started with a feeling and was built by describing it to an AI, with Claude Code, Cursor, Copilot, Lovable, Bolt, Replit or similar. The maker picks a How it was built label.</li>
  <li><strong>Does one clear job</strong> that someone other than the maker would want, and the README explains it.</li>
  <li><strong>Can be set up from the README</strong> by a stranger, or has a working demo.</li>
  <li><strong>Maintained:</strong> at least one commit in the last 12 months.</li>
  <li><strong>Clean:</strong> no secrets in the repo, no hidden tracking and no paywall around the main feature.</li>
</ol>
<section class="prose">
  <h2>What counts as vibe-coded</h2>
  <p><strong>Vibe-coded software starts with a feeling and is built by describing it.</strong> The vibe is why it exists: an annoyance, a hunch that something should exist, a sense there must be a better way. It didn't start from a business plan or a roadmap. The coding is how it was made: AI did the building while the maker steered in plain language.</p>
  <h2>How it was built</h2>
  <ul>${Object.values(BUILT).map((b) => html`<li><strong>${b.label}:</strong> ${b.help}</li>`)}</ul>
  <h2>Not listed</h2>
  <ul>
    <li>Closed-source products, SaaS landing pages and waitlists.</li>
    <li>Starter templates and tutorials with no use of their own.</li>
    <li>Prompt collections and agent configs with no code, for now.</li>
    <li>Forks with no real change from the original.</li>
    <li>Tools built mainly for spam, mass scraping against a site's terms, or account takeover.</li>
  </ul>
  <p>Automations count when the workflow file itself is in the repo, for example an exported n8n or Make workflow.</p>
  <h2>How we check</h2>
  <p>Every submission gets automatic checks and then a human review, and listed projects are rechecked every day. The checks look at the license, the README, the last commit and whether the repo is archived, and run <a href="https://github.com/gitleaks/gitleaks" rel="noopener">Gitleaks</a> for leaked keys. A failed secret scan or a deleted repo hides the listing until it's fixed. No commit for 12 months adds an "unmaintained" label.</p>
  <h2>Show you follow the rules</h2>
  <p>Listed projects can add this badge to their README: <img src="/badge.svg" alt="Listed on allvibed" width="128" height="20"></p>
</section>`,
}));

// About
out('/about/', page({
  title: 'About', path: '/about/',
  body: html`
<section class="page-head"><h1>About allvibed</h1></section>
<section class="prose">
  <p>AI now writes a lot of software, and much of it is slop: no clear purpose, a README that doesn't get a stranger running, leaked keys, abandoned after a week. Some of it is the opposite: small, useful tools that someone built because they felt something should exist, and then looked after.</p>
  <p>allvibed collects the second kind. Every listing is open source, does one job and meets <a href="/rules/">six public rules</a>. You can run it today or fork it and make it yours. Builders can use the rules as a checklist before they start.</p>
  <p>Every listing opens with <strong>The vibe</strong>: the feeling that started it, in the maker's words. We ask every maker before we list their project.</p>
  <p>The site itself is open source. Every listing is a small file in <a href="${SITE.repo}" rel="noopener">our GitHub repo</a>, so anyone can see how it's run and suggest a fix.</p>
  <p>Get in touch at <a href="mailto:${SITE.contact}">${SITE.contact}</a>.</p>
</section>`,
}));

// Submit
out('/submit/', page({
  title: 'Submit a project', path: '/submit/',
  description: 'Built something useful with AI? Submit your open-source project to allvibed.',
  body: html`
<section class="page-head">
  <h1>Submit a project</h1>
  <p class="lede">Built something useful with AI and shared the code? Tell us about it. We review every submission against <a href="/rules/">the rules</a> and aim to answer within 7 days.</p>
  <p>Prefer GitHub? <a href="${SITE.repo}/issues/new?template=submit-listing.yml" rel="noopener">Use the issue form</a> instead.</p>
</section>
<form class="submit-form" method="post" action="/api/submit">
  <fieldset>
    <legend>The project</legend>
    <label>Name <input name="name" required maxlength="60"></label>
    <label>Repository link <span class="hint">GitHub, GitLab or Codeberg</span>
      <input name="repo" type="url" required placeholder="https://github.com/you/project" pattern="https://(github\\.com|gitlab\\.com|codeberg\\.org)/.+"></label>
    <label>Demo link <span class="hint">optional</span><input name="demo" type="url" placeholder="https://"></label>
    <label>Tagline <span class="hint">one line on the job it does, under 100 characters</span>
      <input name="tagline" required maxlength="100"></label>
    <label>The vibe <span class="hint">one or two sentences on the feeling that made you build it, and who else it helps</span>
      <textarea name="vibe" required minlength="20" maxlength="320" rows="3"></textarea></label>
    <label>Category
      <select name="category" required>
        <option value="">Pick one</option>
        ${CATEGORIES.map((c) => html`<option value="${c.slug}">${c.name}</option>`)}
      </select></label>
  </fieldset>
  <fieldset>
    <legend>How it was built</legend>
    ${Object.entries(BUILT).map(([k, b], n) => html`<label class="radio"><input type="radio" name="built" value="${k}"${raw(n === 0 ? ' required' : '')}> <span><strong>${b.label}.</strong> ${b.help}</span></label>`)}
    <label>Which AI tools did you use? <span class="hint">optional</span><input name="built_with" placeholder="Claude Code, Cursor…"></label>
  </fieldset>
  <fieldset>
    <legend>Running it</legend>
    <label>Paid services needed <span class="hint">API keys or paid plans, with a rough monthly cost. Leave empty if none.</span><input name="paid_services"></label>
  </fieldset>
  <fieldset>
    <legend>About you</legend>
    <label>Your name or handle <input name="author" required maxlength="80"></label>
    <label>Where we can reach you <span class="hint">email, or a link to your profile. Only used about this submission and never shown publicly.</span><input name="contact" required maxlength="200"></label>
  </fieldset>
  <fieldset>
    <legend>Confirm</legend>
    <label class="check"><input type="checkbox" name="owner" required> I made this project or help maintain it.</label>
    <label class="check"><input type="checkbox" name="rules" required> It meets <a href="/rules/">the six rules</a>, including no secrets in the repo.</label>
  </fieldset>
  <div class="hp" aria-hidden="true"><label>Leave this empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
  ${turnstileKey ? html`<div class="cf-turnstile" data-sitekey="${turnstileKey}"></div>` : ''}
  <button type="submit">Send for review</button>
  <p class="fine">Your submission becomes a public issue in our GitHub repo, without your contact details.</p>
</form>`,
}));

// Thanks + privacy + 404
out('/thanks/', page({
  title: 'Thanks', path: '/thanks/',
  body: html`
<section class="page-head" data-thanks>
  <h1 data-for="subscribed">You're on the list</h1>
  <h1 data-for="submitted" hidden>Thanks, it's in the queue</h1>
  <p class="lede" data-for="subscribed">You'll get the new tools once a week.</p>
  <p class="lede" data-for="submitted" hidden>We'll review it against the rules and get back to you within 7 days.</p>
  <p><a href="/">Back to browsing</a></p>
</section>`,
}));
out('/oops/', page({
  title: 'Something went wrong', path: '/oops/',
  body: html`<section class="page-head"><h1>That didn't go through</h1><p class="lede" id="oops-reason">Please check the form and try again.</p><p><a href="/submit/">Back to the form</a> or <a href="${SITE.repo}/issues/new?template=submit-listing.yml" rel="noopener">submit on GitHub</a>.</p></section>`,
}));
out('/privacy/', page({
  title: 'Privacy', path: '/privacy/',
  body: html`
<section class="page-head"><h1>Privacy</h1></section>
<section class="prose">
  <p>allvibed has no ads, no tracking scripts and no cookies of its own.</p>
  <h2>Newsletter</h2>
  <p>When you subscribe, we store your email address and the date you signed up, and use them only to send the weekly email. We never sell or share the list. To leave, use the link in any email or write to <a href="mailto:${SITE.contact}">${SITE.contact}</a> and we'll delete your address.</p>
  <h2>Submissions</h2>
  <p>A submission becomes a public issue in our GitHub repo. Your contact details are not published: we keep them only to talk to you about the submission.</p>
  <h2>Hosting</h2>
  <p>The site runs on Cloudflare Pages. Cloudflare processes basic request data, such as IP addresses, to serve and protect the site. ${turnstileKey ? 'Forms use Cloudflare Turnstile to stop spam.' : ''}</p>
</section>`,
}));
out('/404.html', page({
  title: 'Not found', path: '/404.html',
  body: html`<section class="page-head"><h1>Nothing here</h1><p class="lede">That page doesn't exist, or the listing was taken down. <a href="/">Browse the directory</a>.</p></section>`,
}));

// Data outputs
const publicItem = (i) => ({
  slug: i.slug, name: i.name, tagline: i.tagline, vibe: i.vibe, built: i.built, repo: i.repo, demo: i.demo ?? null,
  author: i.author, category: i.category, tags: i.tags ?? {}, setup: i.setup, paid_services: i.paid_services ?? null,
  editors_pick: i.editors_pick, added: i.added, url: `${SITE.url}/p/${i.slug}/`,
  stars: i.stats.stars ?? null, forks: i.stats.forks ?? null, license: i.stats.license ?? null,
  last_commit: i.stats.last_commit ?? null, unmaintained: Boolean(isUnmaintained(i)),
});
writeFileSync(join(OUT, 'listings.json'), JSON.stringify({
  generated: now.toISOString(), categories: CATEGORIES.map(({ slug, name }) => ({ slug, name })), listings: items.map(publicItem),
}, null, 2));

const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>New on allvibed</title>
<link>${SITE.url}/</link>
<atom:link href="${SITE.url}/feed.xml" rel="self" type="application/rss+xml"/>
<description>${esc(SITE.promise)}</description>
<language>en</language>
${items.slice(0, 50).map((i) => `<item>
  <title>${esc(i.name)}: ${esc(i.tagline)}</title>
  <link>${SITE.url}/p/${i.slug}/</link>
  <guid isPermaLink="true">${SITE.url}/p/${i.slug}/</guid>
  <pubDate>${new Date(`${i.added}T09:00:00Z`).toUTCString()}</pubDate>
  <category>${esc(catBySlug[i.category].name)}</category>
  <description>${esc(`The vibe: ${i.vibe}`)}</description>
</item>`).join('\n')}
</channel>
</rss>
`;
writeFileSync(join(OUT, 'feed.xml'), rss);

const urls = ['/', '/new/', '/picks/', '/rules/', '/about/', '/submit/', ...CATEGORIES.map((c) => `/c/${c.slug}/`), ...items.map((i) => `/p/${i.slug}/`)];
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${SITE.url}${u}</loc></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(OUT, 'robots.txt'), includeDrafts ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${SITE.url}/sitemap.xml\n`);

console.log(`Built ${items.length} listing(s)${includeDrafts ? ' (drafts included)' : ''} into dist/.`);
