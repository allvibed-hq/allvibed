// Builds the static site into dist/.
// INCLUDE_DRAFTS=1 also shows draft listings (for previews and local work).
import { mkdirSync, rmSync, writeFileSync, readFileSync, cpSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import {
  ROOT, SITE, CATEGORIES, BUILT, SETUP, TAG_LABELS, OSI_LICENSES, DAY_MS, RUNS_ON, SETUP_EFFORT, FUN, ROOMS,
  loadListings, loadStats, validateListing, visibility, parseRepo, loadIssues, validateIssue,
} from './lib.mjs';
import { renderOg, OG_WIDTH, OG_HEIGHT } from './og.mjs';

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
  .sort((a, b) => b.added.localeCompare(a.added) || (b.stats.stars ?? 0) - (a.stats.stars ?? 0) || a.name.localeCompare(b.name));

const allIssues = loadIssues();
const issueErrors = allIssues.flatMap((x) => validateIssue(x, x.file));
if (issueErrors.length) {
  console.error(issueErrors.map((e) => `✗ issues/${e}`).join('\n'));
  process.exit(1);
}
const issues = allIssues.filter((x) => x.status === 'published' || includeDrafts);

const catBySlug = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c]));
const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c.slug, items.filter((i) => i.category === c.slug)]));
const picks = items.filter((i) => i.editors_pick);
const wing = items.filter((i) => i.room);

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
// Shortens text at a word boundary, for meta descriptions.
const clip = (text, max) => (text.length <= max ? text : `${text.slice(0, text.lastIndexOf(' ', max - 1)).replace(/[,.;:]$/, '')}…`);
const tagList = (i) => [...(i.tags?.platform || []), ...(i.tags?.built_with || []), ...(i.tags?.needs || [])];

// ---------- components ----------
const icons = {
  star: raw('<svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14"><path fill="currentColor" d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.75.75 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/></svg>'),
  arrow: raw('<svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12"><path d="M5 3h8v8M13 3 3 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'),
  logo: raw('<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path d="M3 8c3-3 6 3 9 0s6 3 9 0M3 13c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'),
  sun: raw('<svg class="i-sun" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'),
  moon: raw('<svg class="i-moon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>'),
};

// Under 10 stars a project is labelled New instead, so young projects don't look weak.
const starsLabel = (i) => (i.stats.stars != null && i.stats.stars >= 10
  ? html`<span class="stars" title="Stars">${icons.star} ${fmtNum(i.stats.stars)}</span>`
  : html`<span class="new-badge" title="Fewer than 10 stars so far">New</span>`);

// The repo's icon or a screenshot crop when we have one; otherwise the first letter.
const appIcon = (i, size = 'md') => (i.icon && !i.room
  ? html`<img class="app-icon app-icon-${size}" src="/icons/${i.icon}" alt="" width="40" height="40" loading="lazy">`
  : html`<span class="app-icon app-icon-${size}" aria-hidden="true">${[...i.name][0].toUpperCase()}</span>`);

// ---------- Apps page pieces: list rows (Lines), cards (Cards), tags ----------
const fmtInt = (n) => Number(n || 0).toLocaleString('en-US');
const owner = (i) => parseRepo(i.repo)?.owner || i.author.name;
const initial = (i) => [...i.name.replace(/^gh-/, '')][0].toUpperCase();
// A screenshot when we have one, else the drawn art or icon, else nothing (the first letter shows).
const picture = (i) => (i.screenshots?.[0] ? `/screenshots/${i.screenshots[0]}` : i.icon ? `/icons/${i.icon}` : '');
const runsOf = (i) => RUNS_ON.filter((r) => r.tags.some((t) => i.tags?.platform?.includes(t))).map((r) => r.label);
const setupText = (i) => (i.setup ? `Setup: ${SETUP[i.setup]}` : 'Setup not checked yet');
const updatedText = (i) => (i.stats.last_commit ? `Updated ${ago(i.stats.last_commit)}` : 'Update date not checked');
const tierTag = (i) => (i.editors_pick
  ? html`<span class="tag tag-pick">allvibed pick</span>`
  : html`<span class="tag tag-new" title="Passed the automatic checks. Not reviewed by a person yet.">New, not reviewed</span>`);
const funTag = (i) => (i.fun ? html`<span class="tag tag-fun">${FUN[i.fun]}</span>` : '');
const vline = (i) => (i.vibe ? html`<p class="vline"><b>THE VIBE</b>${i.vibe}</p>` : '');
const thumb = (i) => (picture(i)
  ? html`<span class="av-thumb"><img src="${picture(i)}" alt="" loading="lazy" width="64" height="64"></span>`
  : html`<span class="av-thumb" aria-hidden="true">${initial(i)}</span>`);
const line = (i) => html`
<li class="av-line">${thumb(i)}
  <div><div class="av-nl"><a class="av-name" href="/p/${i.slug}/">${i.name}</a><span class="av-owner">by ${owner(i)}</span>${tierTag(i)}${funTag(i)}</div>
  <p class="av-what">${i.tagline}</p>${vline(i)}</div>
  <div class="av-facts"><div class="st">★ ${fmtInt(i.stats.stars)}</div><div>${updatedText(i)}</div><div>${setupText(i)}</div>
  ${runsOf(i).length ? html`<div class="av-plats" aria-label="Runs on">${runsOf(i).map((r) => html`<span>${r}</span>`)}</div>` : ''}</div>
</li>`;
const lines = (list, empty) => (list.length
  ? html`<ol class="av-lines">${list.map(line)}</ol>`
  : html`<div class="av-empty"><p>${empty}</p><small>Know one that fits? <a href="/submit/">Suggest it</a>. Someone may build it.</small></div>`);
const wingArt = (i) => (picture(i) ? html`<img src="${picture(i)}" alt="${i.screenshots?.length ? `Screenshot of ${i.name}` : ''}" loading="lazy">` : html`<span class="av-ph c${i.name.length % 4}"><span class="ini">${initial(i)}</span></span>`);
// What the Apps page script needs for each app. Short keys keep the page small.
const appData = (i) => ({
  s: i.slug, n: i.name, o: owner(i), w: i.tagline, v: i.vibe || '', c: i.category, st: i.stats.stars ?? 0, l: i.stats.last_commit || null,
  p: i.editors_pick ? 1 : 0, f: i.fun ? FUN[i.fun] : '', r: runsOf(i), rep: i.replaces || [], e: i.setup ? SETUP_EFFORT[i.setup] : 9,
  sl: i.setup ? SETUP[i.setup] : '', img: picture(i), lic: i.stats.license && i.stats.license !== 'NOASSERTION' ? i.stats.license : '',
});
// Line icons for categories and "Runs on" buttons (24px grid, drawn with currentColor).
const CAT_ICONS = {
  all: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  'productivity-and-work': '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
  'home-and-self-hosted': '<path d="M4 11 12 4l8 7"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/>',
  'developer-tools': '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>',
  'ai-agents-and-assistants': '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="M12 8.5 13.2 11 15.5 12 13.2 13 12 15.5 10.8 13 8.5 12 10.8 11Z"/>',
  'automations-and-workflows': '<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>',
  'money-and-data': '<circle cx="12" cy="12" r="8"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5V8M12 16v1.5"/>',
  'media-and-creativity': '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4 4 3 3-2 4 3"/>',
  'life-learning-and-fun': '<path d="M5 18 12 4l7 14"/><path d="M8.5 11h7"/><path d="M12 18v3"/><path d="M9 21h6"/>',
};
const RUN_ICONS = {
  browser: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18"/>',
  terminal: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m7 10 3 2-3 2M12 15h5"/>',
  mac: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 18h18"/>',
  windows: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16v4"/>',
  linux: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h5"/>',
  android: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M10 18h4"/>',
  iphone: '<rect x="7" y="3" width="10" height="18" rx="3"/><path d="M11 5.5h2"/>',
  server: '<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/><path d="M8 7h.01M8 17h.01"/>',
};
const lineIcon = (paths, size = 18) => raw(`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`);
const searchIcon = raw('<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></g></svg>');
const xIcon = raw('<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>');

// Small card for the front page and issues: icon, name, category, tagline.
const miniCard = (i) => html`
<a class="mini" href="/p/${i.slug}/">${appIcon(i, 'sm')}<span><strong>${i.name}</strong> <span class="muted">· ${catBySlug[i.category].name}</span><br><span class="mini-tag">${i.tagline}</span></span></a>`;

function signup(where, { title = 'Get each issue on Friday', blurb = '', style = '' } = {}) {
  return html`
<form class="signup ${style}" method="post" action="/api/subscribe"${raw(where === 'side' ? ' id="subscribe"' : '')}>
  <label for="email-${where}">${title}</label>
  ${blurb ? html`<p class="signup-blurb">${blurb}</p>` : ''}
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

// Plain text with blank-line paragraphs and [text](/path or https://…) links. Everything else is escaped.
const prose = (text) => String(text || '').trim().split(/\n\s*\n/).map((para) => {
  const parts = [];
  let last = 0;
  for (const m of para.matchAll(/\[([^\]]+)\]\(((?:\/|https:\/\/)[^\s)]*)\)/g)) {
    parts.push(esc(para.slice(last, m.index)), `<a href="${esc(m[2])}">${esc(m[1])}</a>`);
    last = m.index + m[0].length;
  }
  parts.push(esc(para.slice(last)));
  return raw(`<p>${parts.join('').replace(/\s*\n\s*/g, ' ')}</p>`);
});

const timeline = (steps) => html`
<ol class="timeline">
  ${steps.map((t) => html`<li class="step step-${t.state}"><span class="dot" aria-hidden="true"></span><span class="when">${t.when}</span><span class="what"><span><strong>${t.title}</strong>${t.state !== 'next' ? html`<span class="state">${t.state === 'done' ? 'Done' : 'Now'}</span>` : ''}</span>${t.text ? html`<span class="muted">${t.text}</span>` : ''}</span></li>`)}
</ol>`;

// ---------- search engines: structured data and page metadata ----------
const abs = (path) => `${SITE.url}${path}`;
// JSON-LD goes inside a <script>, so "<" is escaped to keep text like "</script>" from closing it.
const jsonLd = (data) => raw(`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`);
const ORG = { '@type': 'Organization', '@id': `${SITE.url}/#org`, name: SITE.name, url: `${SITE.url}/`, logo: abs('/favicon.svg'), email: SITE.contact, sameAs: [SITE.repo] };
const WEBSITE = { '@type': 'WebSite', '@id': `${SITE.url}/#website`, name: SITE.name, url: `${SITE.url}/`, description: SITE.promise, inLanguage: 'en', publisher: { '@id': ORG['@id'] } };
const crumbs = (trail) => ({
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(([name, path], n) => ({ '@type': 'ListItem', position: n + 1, name, item: abs(path) })),
});
const itemList = (list) => ({
  '@type': 'ItemList', numberOfItems: list.length,
  itemListElement: list.map((i, n) => ({ '@type': 'ListItem', position: n + 1, url: abs(`/p/${i.slug}/`), name: i.name })),
});
// Pages left out of the sitemap and marked noindex, such as empty categories and form results.
const noindexPaths = new Set();
// Share images to draw after the pages are written: file name → layout. See scripts/og.mjs.
const ogJobs = new Map([['default', { kind: 'plain', heading: 'Open-source vibe-coded apps that do one job well', sub: 'A weekly newsletter and a hand-picked directory. Every tool meets the six rules.' }]]);
const ogName = (path) => (path === '/' ? 'home' : path.replace(/^\/|\/$/g, '').replace(/[^a-z0-9-]+/gi, '-'));

// fullTitle: the whole <title> when the short title plus " · allvibed" would not say enough.
// og: the share image's layout for this page (scripts/og.mjs); without one it gets a plain card of its title.
// full: the body brings its own .wrap blocks (for full-width bands such as the Apps page header).
function page({ title, fullTitle: givenTitle, description = SITE.promise, path, body, section = '', type = 'website', schema = [], noindex = false, published, modified, og, full = false }) {
  const fullTitle = givenTitle || (title ? `${title} · ${SITE.name}` : `${SITE.name}: open-source vibe-coded apps that do one job well`);
  if (noindex) noindexPaths.add(path);
  let ogFile = 'default';
  if (!noindex && path !== '/') {
    ogFile = ogName(path);
    ogJobs.set(ogFile, og || { kind: 'plain', heading: title || fullTitle, sub: description });
  }
  const ogImage = `${SITE.url}/og/${ogFile}.png`;
  const graph = [WEBSITE, ORG, ...schema].map((x) => ({ ...x }));
  const nav = [['/', 'Newsletter', 'newsletter'], ['/apps/', 'Apps', 'apps'], ['/rules/', 'The rules', 'rules'], ['/submit/', 'Submit', 'submit']];
  return html`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${fullTitle}</title>
<meta name="description" content="${description}">
${noindex || includeDrafts ? html`<meta name="robots" content="noindex">` : ''}
<link rel="canonical" href="${SITE.url}${path}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${fullTitle}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${SITE.url}${path}">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:locale" content="en_GB">
${published ? html`<meta property="article:published_time" content="${published}">` : ''}
${modified ? html`<meta property="article:modified_time" content="${modified}">` : ''}
<meta property="og:image" content="${ogImage}">
<meta property="og:image:width" content="${OG_WIDTH}">
<meta property="og:image:height" content="${OG_HEIGHT}">
<meta property="og:image:alt" content="${fullTitle}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${fullTitle}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${ogImage}">
${jsonLd({ '@context': 'https://schema.org', '@graph': graph })}
<meta name="theme-color" content="#eceff4" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#2e3440" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="allvibed" href="/feed.xml">
<link rel="stylesheet" href="/styles.css">
<script src="/theme.js"></script>
${turnstileKey ? html`<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>` : ''}
<script src="/app.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${includeDrafts ? html`<div class="preview-bar">Preview build: draft listings are shown and are not public yet.</div>` : ''}
<header class="site-header">
  <div class="wrap header-row">
    <a class="logo" href="/" aria-label="allvibed home">${icons.logo}allvibed</a>
    <nav aria-label="Main">
      ${nav.map(([href, label, key]) => html`<a href="${href}"${raw(section === key ? ' aria-current="page"' : '')}>${label}</a>`)}
    </nav>
    <button type="button" class="theme-toggle" data-theme-toggle aria-label="Switch between light and dark mode" title="Light or dark">${icons.moon}${icons.sun}</button>
  </div>
</header>
<main id="main"${raw(full ? '' : ' class="wrap"')}>
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div class="footer-brand">
        <p class="footer-logo">allvibed</p>
        <p>Open-source tools built with AI that do one job well.</p>
        <p>A weekly newsletter and a hand-picked directory.</p>
      </div>
      <nav class="footer-col" aria-label="Site"><strong>Site</strong><a href="/about/">About</a><a href="/rules/">The rules</a><a href="/contact/">Contact</a><a href="/privacy/">Privacy policy</a></nav>
      <nav class="footer-col" aria-label="Support"><strong>Support</strong><a href="/donate/">Donate</a><a href="/sponsors/">Sponsors</a><a href="/submit/">Submit an app</a></nav>
      <nav class="footer-col" aria-label="Browse"><strong>Browse</strong><a href="/apps/">Apps</a><a href="/weird-wing/">The Weird Wing</a><a href="/issues/">Newsletter</a></nav>
      <nav class="footer-col" aria-label="Follow"><strong>Follow</strong><a href="/feed.xml">RSS</a><a href="${SITE.repo}" rel="noopener">GitHub</a></nav>
    </div>
    <p class="footer-note">Apps marked New passed automatic checks only; allvibed picks are also reviewed by a person. Read the code before you run it. Star counts come from GitHub and GitLab.</p>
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
// Self-hosted fonts (no third-party requests): Inter for the interface, Newsreader for titles and vibe lines.
mkdirSync(join(OUT, 'fonts'), { recursive: true });
for (const [pkg, file] of [['inter', 'inter-latin-400-normal'], ['inter', 'inter-latin-600-normal'], ['inter', 'inter-latin-700-normal'],
  ['inter', 'inter-latin-800-normal'], ['newsreader', 'newsreader-latin-600-normal'], ['newsreader', 'newsreader-latin-400-italic']]) {
  cpSync(join(ROOT, 'node_modules', '@fontsource', pkg, 'files', `${file}.woff2`), join(OUT, 'fonts', `${file}.woff2`));
}
for (const dir of ['screenshots', 'icons']) {
  if (existsSync(join(ROOT, 'listings', dir))) cpSync(join(ROOT, 'listings', dir), join(OUT, dir), { recursive: true });
}

// Newsletter issues
const issueApps = (issue) => (issue.apps || []).map((slug) => items.find((i) => i.slug === slug)).filter(Boolean);
const issueDate = (issue) => new Date(`${issue.date}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const latest = issues[0];

// Front page: the latest issue first, then the newest tools.
out('/', page({
  path: '/', section: 'newsletter',
  description: 'A weekly newsletter and a hand-picked directory of open-source vibe-coded apps: useful tools built with AI that you can run or fork today.',
  schema: [{ '@type': 'CollectionPage', '@id': `${SITE.url}/#page`, url: `${SITE.url}/`, name: 'allvibed', isPartOf: { '@id': WEBSITE['@id'] }, about: 'Open-source software built with AI (vibe coding)' }],
  body: html`
<div class="front">
  <div class="front-main">
    ${latest ? html`
    <article class="issue-card">
      <p class="kicker">Latest issue · Issue ${latest.number}</p>
      <h1 class="issue-title"><a href="/issues/${latest.number}/">${latest.title}</a></h1>
      <p class="lede">${latest.summary}</p>
      ${latest.timeline?.length ? timeline(latest.timeline) : issueApps(latest).length ? html`<div class="mini-list">${issueApps(latest).slice(0, 3).map(miniCard)}</div>` : ''}
      <p class="actions"><a class="button" href="/issues/${latest.number}/">Read issue ${latest.number}</a><a class="button ghost" href="/submit/">Suggest a tool</a></p>
    </article>` : html`<article class="issue-card"><h1 class="issue-title">The first issue is on its way</h1><p class="lede">${SITE.promise}</p></article>`}
  </div>
  <aside class="front-side">
    ${signup('side', { blurb: 'New tools that meet the rules, and one story about how someone built theirs.', style: 'signup-dark' })}
    <div class="side-card">
      <p><strong>In the directory</strong></p>
      <p class="muted">${items.length} open-source apps built with AI. Search by what they do or what they replace.</p>
      <a href="/apps/">Find an app →</a>
    </div>
    ${wing.length ? html`<div class="side-card">
      <p><strong>The Weird Wing</strong></p>
      <p class="muted">Operating systems nobody asked for, AI making fun of AI, and games starring unlikely heroes.</p>
      <a href="/weird-wing/">Visit the wing →</a>` : ''}
    </div>
  </aside>
</div>
<section class="section">
  <div class="section-head"><h2>New in the directory</h2><a href="/apps/">All apps →</a></div>
  ${items.length ? html`<div class="mini-grid">${items.slice(0, 6).map(miniCard)}</div>` : html`<p class="empty">The first tools are being checked now. They appear here once their makers say yes.</p>`}
</section>
${issues.length > 1 ? html`
<section class="section">
  <div class="section-head"><h2>Past issues</h2><a href="/issues/">All issues →</a></div>
  <ul class="issue-list">${issues.slice(1, 6).map((x) => html`<li><a href="/issues/${x.number}/"><span class="muted">Issue ${x.number} · ${issueDate(x)}</span><strong>${x.title}</strong></a></li>`)}</ul>
</section>` : ''}`,
}));

for (const [n, issue] of issues.entries()) {
  const apps = issueApps(issue);
  const weird = issue.weird?.app ? items.find((i) => i.slug === issue.weird.app) : null;
  const queue = (issue.queue || []).map((slug) => items.find((i) => i.slug === slug)).filter(Boolean);
  const newer = issues[n - 1];
  const older = issues[n + 1];
  const issuePath = `/issues/${issue.number}/`;
  out(issuePath, page({
    fullTitle: `${issue.title} · allvibed newsletter, issue ${issue.number}`,
    description: issue.summary, path: issuePath, section: 'newsletter',
    type: 'article', published: `${issue.date}T09:00:00Z`,
    og: { kind: 'issue', number: issue.number, title: issue.title, summary: issue.summary, when: issueDate(issue) },
    schema: [
      {
        '@type': 'BlogPosting', headline: issue.title, description: issue.summary, url: abs(issuePath), mainEntityOfPage: abs(issuePath),
        datePublished: `${issue.date}T09:00:00Z`, author: { '@id': ORG['@id'] }, publisher: { '@id': ORG['@id'] }, inLanguage: 'en',
        isPartOf: { '@type': 'Periodical', name: 'The allvibed newsletter', url: abs('/issues/') },
        ...(apps.length ? { mentions: apps.map((i) => ({ '@type': 'SoftwareApplication', name: i.name, url: abs(`/p/${i.slug}/`) })) } : {}),
      },
      crumbs([['Newsletter', '/issues/'], [`Issue ${issue.number}`, issuePath]]),
    ],
    body: html`
<article class="issue">
  <p class="kicker">Issue ${issue.number} · ${issueDate(issue)}</p>
  <h1 class="issue-title">${issue.title}</h1>
  <div class="issue-prose">${prose(issue.intro)}</div>
  ${issue.timeline?.length ? html`<h2>${issue.timeline_heading || 'What happens next'}</h2>${timeline(issue.timeline)}` : ''}
  ${issue.note ? html`<div class="is-note"><span class="is-avatar" aria-hidden="true">${(issue.signed || 'J')[0]}</span><div class="issue-prose">${prose(issue.note)}${issue.signed ? html`<p class="is-sign">${issue.signed}</p>` : ''}</div></div>` : ''}
  ${apps.length ? html`
  <h2 id="apps">${issue.apps_heading || 'This week'}</h2>
  ${issue.apps_intro ? html`<p class="muted">${issue.apps_intro}</p>` : ''}
  <ol class="is-apps">${apps.map((i) => html`
    <li class="is-app">${vline(i)}<h3><a href="/p/${i.slug}/">${i.name}</a>${tierTag(i)}${funTag(i)}</h3><p>${i.tagline}</p>
      <p class="av-meta">★ ${fmtInt(i.stats.stars)} · ${updatedText(i)} · ${licenseLabel(i.stats.license)} · <a href="/c/${i.category}/">${catBySlug[i.category].name}</a></p></li>`)}
  </ol>` : ''}
  ${weird ? html`
  <h2 id="weird">${issue.weird.heading || 'The weird one'}</h2>
  <div class="is-weird"><div class="ww-shot"><div class="ww-art">${wingArt(weird)}</div></div>
    <div>${funTag(weird)}<h3><a href="/p/${weird.slug}/">${issue.weird.headline || weird.name}</a></h3>${vline(weird)}<div class="issue-prose">${prose(issue.weird.text || weird.tagline)}</div>
    <p class="av-meta">★ ${fmtInt(weird.stats.stars)} · ${licenseLabel(weird.stats.license)} · <a href="${weird.repo}" rel="noopener">${owner(weird)}/${weird.name}</a></p></div></div>` : ''}
  ${queue.length ? html`
  <h2 id="queue">From the New queue</h2>
  <p class="muted">Fresh in the directory. Not reviewed yet: they passed the automatic checks only.</p>
  <ul class="is-queue">${queue.map((i) => html`<li>${appIcon(i, 'sm')}<span><a href="/p/${i.slug}/">${i.name}</a> · ${i.tagline} <span class="muted">★ ${fmtInt(i.stats.stars)}</span></span></li>`)}</ul>` : ''}
  <p class="issue-cta"><a href="/submit/">Know a tool that fits? Suggest it →</a></p>
  ${signup(`issue-${issue.number}`, { title: 'Get the next issue on Friday', style: 'signup-card' })}
  <nav class="issue-nav" aria-label="Issues">
    ${older ? html`<a href="/issues/${older.number}/">← Issue ${older.number}</a>` : html`<span class="muted">← Previous issue</span>`}
    <a href="/issues/">All issues</a>
    ${newer ? html`<a href="/issues/${newer.number}/">Issue ${newer.number} →</a>` : html`<span class="muted">Next issue →</span>`}
  </nav>
</article>`,
  }));
}

out('/issues/', page({
  fullTitle: 'The allvibed newsletter: open-source vibe-coded apps every Friday',
  og: { kind: 'plain', heading: 'The allvibed newsletter', sub: 'New open-source tools built with AI, and one story about how someone built theirs. Every Friday.' },
  path: '/issues/', section: 'newsletter',
  description: 'Every issue of the allvibed newsletter: useful open-source tools built with AI, every Friday.',
  schema: [{
    '@type': 'CollectionPage', name: 'The allvibed newsletter', url: abs('/issues/'),
    hasPart: issues.map((x) => ({ '@type': 'BlogPosting', headline: x.title, url: abs(`/issues/${x.number}/`), datePublished: `${x.date}T09:00:00Z` })),
  }],
  body: html`
<section class="page-head"><h1>The newsletter</h1><p class="lede">One email every Friday: new tools that meet the rules, and one story about how someone built theirs.</p></section>
${signup('archive', { style: 'signup-card' })}
<ul class="issue-list">${issues.map((x) => html`<li><a href="/issues/${x.number}/"><span class="muted">Issue ${x.number} · ${issueDate(x)}</span><strong>${x.title}</strong><span class="muted">${x.summary}</span></a></li>`)}</ul>`,
}));

// Apps: the whole directory. The list is in the page for search engines and visitors without scripts;
// /apps.js adds search, filters, sorting and the Lines | Cards switch.
const catCount = (slug) => byCategory[slug].length;
const catButtons = (mode, active = '') => html`<ul class="av-cats" id="${mode === 'filter' ? 'cats' : 'catlinks'}">
  ${[['all', 'All categories', items.length, '/apps/'], ...CATEGORIES.map((c) => [c.slug, c.name, catCount(c.slug), `/c/${c.slug}/`])].map(([slug, name, n, href]) => (mode === 'filter'
    ? html`<li><button type="button" data-cat="${slug}" aria-pressed="${slug === 'all' ? 'true' : 'false'}"${raw(n ? '' : ' class="zero"')}>${lineIcon(CAT_ICONS[slug])}<span class="lbl">${name}</span><span class="n" data-cat-n="${slug}">${n}</span></button></li>`
    : html`<li><a href="${href}"${raw(active === slug ? ' aria-current="page"' : '')}${raw(n ? '' : ' class="zero"')}>${lineIcon(CAT_ICONS[slug])}<span class="lbl">${name}</span><span class="n">${n}</span></a></li>`))}
</ul>`;
const SORTS = [['recent', 'Recently added'], ['updated', 'Recently updated'], ['stars', 'Most stars'], ['picks', 'Picks first'], ['az', 'A to Z']];
const TRY = { what: ['split a bill', 'read articles aloud', 'terminal', 'Home Assistant'], rep: ['Splitwise', 'Postman', 'Speechify', 'Google Keep'] };
const funCount = items.filter((i) => i.fun).length;

out('/apps/', page({
  fullTitle: 'Open-source vibe-coded apps and tools · allvibed',
  og: { kind: 'plain', heading: 'Find an app someone already vibe-coded', sub: 'Open-source apps built with AI, checked against clear rules. Look here before you build your own.' },
  path: '/apps/', section: 'apps', full: true,
  description: `Search ${items.length} open-source vibe-coded apps by what they do or what they replace. Filter by category, platform, setup effort and last update.`,
  schema: [{ '@type': 'CollectionPage', name: 'Apps', url: abs('/apps/'), mainEntity: itemList(items) }],
  body: html`
<div class="apps-page">
<header class="av-band">
  <div class="wrap">
    <h1>Find an app someone already made</h1>
    <p class="lede">Open-source apps people vibe-coded, checked against <a href="/rules/">our rules</a>. Look here before you build your own.</p>
    <form class="av-field" id="field" role="search" aria-label="Search apps" action="/apps/">
      <div class="av-mode" role="group" aria-label="Search by" hidden>
        <button type="button" data-mode="what" aria-pressed="true">What it does</button>
        <button type="button" data-mode="rep" aria-pressed="false">What it replaces</button>
      </div>
      <div class="av-q">${searchIcon}<span class="pre" aria-hidden="true">Replaces:</span>
        <label for="q" class="sr-only">Search apps by what you need</label>
        <input id="q" name="q" type="search" autocomplete="off" spellcheck="false" placeholder="Search ${items.length} apps by what you need" aria-describedby="count">
      </div>
      <button type="button" class="av-clear" id="clear" aria-label="Clear search">${xIcon}</button>
    </form>
    <div class="av-try" id="try" hidden></div>
  </div>
</header>
<div class="wrap">
  <div class="av-layout">
    <aside class="av-side" id="side" aria-label="Filter and sort" tabindex="-1">
      <div class="av-sheethead"><h2>Filter and sort</h2><button type="button" class="av-done" id="done">Show apps</button></div>
      <section class="av-sec av-mob" aria-labelledby="h-sort-m" hidden data-js>
        <h2 id="h-sort-m">Sort</h2>
        <div class="av-pills">${SORTS.map(([k, l]) => html`<button type="button" class="av-pill" data-sort="${k}" aria-pressed="${k === 'recent' ? 'true' : 'false'}">${l}</button>`)}</div>
      </section>
      <section class="av-sec" aria-label="Editor's picks" hidden data-js>
        <ul class="av-cats"><li><button type="button" data-pick aria-pressed="false"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg><span class="lbl">Editor's picks only</span><span class="n" id="pickn">${picks.length}</span></button></li></ul>
        ${picks.length ? '' : html`<p class="av-hint">The first allvibed picks arrive once their makers say yes.</p>`}
      </section>
      <section class="av-sec" aria-labelledby="h-cat">
        <h2 id="h-cat">Category</h2>
        <div data-nojs>${catButtons('links', 'all')}</div>
        <div hidden data-js>${catButtons('filter')}</div>
      </section>
      <section class="av-sec" aria-labelledby="h-shelf" hidden data-js>
        <h2 id="h-shelf">Shelf</h2>
        <div class="av-pills">
          <button type="button" class="av-pill" data-shelf="useful" aria-pressed="false">Gets things done</button>
          <button type="button" class="av-pill" data-shelf="both" aria-pressed="true">Both</button>
          <button type="button" class="av-pill" data-shelf="fun" aria-pressed="false">Just for fun</button>
        </div>
        ${funCount ? html`<a class="av-wing" href="/weird-wing/">Visit the Weird Wing →</a>` : ''}
      </section>
      <section class="av-sec" aria-labelledby="h-runs" hidden data-js>
        <h2 id="h-runs">Runs on</h2>
        <div class="av-runs">${RUNS_ON.map((r) => html`<button type="button" data-run="${r.label}" aria-pressed="false">${lineIcon(RUN_ICONS[r.key])}<span>${r.label}</span></button>`)}</div>
      </section>
      <section class="av-sec" aria-labelledby="h-setup" hidden data-js>
        <h2 id="h-setup">Setup effort <small>at most</small></h2>
        <div class="av-seg">
          <button type="button" data-setup="1" aria-pressed="false">Easy</button>
          <button type="button" data-setup="2" aria-pressed="false">Medium</button>
          <button type="button" data-setup="9" aria-pressed="true">Any</button>
        </div>
        <p class="av-hint">Easy or Medium hides apps whose setup we haven't checked yet.</p>
      </section>
      <section class="av-sec" aria-labelledby="h-upd" hidden data-js>
        <h2 id="h-upd">Updated</h2>
        <label for="upd" class="av-rangeval" id="updval">Any time</label>
        <input type="range" id="upd" min="1" max="12" step="1" value="12" aria-describedby="updhint">
        <p class="av-hint" id="updhint">Slide left to hide quiet projects.</p>
      </section>
      <section class="av-sec" aria-labelledby="h-fun" hidden data-js>
        <h2 id="h-fun">Kind of fun</h2>
        <div class="av-pills">${Object.values(FUN).map((f) => html`<button type="button" class="av-pill" data-fun="${f}" aria-pressed="false">${f}</button>`)}</div>
      </section>
      <div class="av-sidefoot" hidden data-js><button type="button" class="av-link" id="reset">Reset</button></div>
    </aside>
    <div class="av-scrim" id="scrim"></div>
    <section class="av-results" aria-label="Apps">
      <div class="av-rhead">
        <p class="av-count" id="count" tabindex="-1" aria-live="polite">${items.length} apps${picks.length ? '' : html`, <em>none of them picks yet</em>`}</p>
        <div class="av-tools" hidden data-js>
          <div class="av-sort">Sorted by
            <button class="av-sortbtn" type="button" id="sortbtn" aria-haspopup="menu" aria-expanded="false" aria-controls="sortmenu"><b id="sortlbl">Recently added</b> <span aria-hidden="true">▾</span></button>
            <ul class="av-menu" id="sortmenu" role="menu" aria-label="Sort apps" hidden>${SORTS.map(([k, l]) => html`<li role="none"><button type="button" role="menuitemradio" data-sort="${k}" aria-checked="${k === 'recent' ? 'true' : 'false'}">${l}</button></li>`)}</ul>
          </div>
          <div class="av-view" role="group" aria-label="Show apps as">
            <button type="button" data-view="lines" aria-pressed="true"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>Lines</button>
            <button type="button" data-view="cards" aria-pressed="false"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="5" height="5" rx="1.2" fill="currentColor"/><rect x="9" y="2" width="5" height="5" rx="1.2" fill="currentColor"/><rect x="2" y="9" width="5" height="5" rx="1.2" fill="currentColor"/><rect x="9" y="9" width="5" height="5" rx="1.2" fill="currentColor"/></svg>Cards</button>
          </div>
        </div>
      </div>
      <p class="av-showing" id="showing" hidden></p>
      <div id="results">${lines(items, 'The first apps are being checked now.')}</div>
    </section>
  </div>
</div>
<button type="button" class="av-fab" id="fab" aria-controls="side" aria-expanded="false" hidden data-js>
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></g></svg>
  Filter and sort <span class="dot" id="fabn"></span>
</button>
${raw(`<script type="application/json" id="apps-data">${JSON.stringify({
    apps: items.map(appData), cats: Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.name])), catIcons: CAT_ICONS, try: TRY, today: now.toISOString().slice(0, 10),
  }).replace(/</g, '\\u003c')}</script>`)}
<script src="/apps.js" defer></script>
</div>`,
}));

// Category pages: the same list rows, with the categories beside them.
for (const c of CATEGORIES) {
  const list = byCategory[c.slug];
  out(`/c/${c.slug}/`, page({
    fullTitle: `${c.seo_title} · allvibed`, section: 'apps', full: true,
    description: `${c.seo_title}: ${c.blurb}. Open source and checked against clear rules.`,
    path: `/c/${c.slug}/`,
    // An empty category is a thin page: keep it out of search until something is listed in it.
    noindex: list.length === 0,
    og: { kind: 'plain', heading: c.seo_title, sub: `${c.blurb}.` },
    schema: [
      { '@type': 'CollectionPage', name: c.seo_title, url: abs(`/c/${c.slug}/`), mainEntity: itemList(list) },
      crumbs([['Apps', '/apps/'], [c.name, `/c/${c.slug}/`]]),
    ],
    body: html`
<header class="av-band">
  <div class="wrap">
    <p class="crumbs"><a href="/apps/">Apps</a> / Category</p>
    <h1>${c.name}</h1>
    <p class="lede">${c.blurb}. <a href="/apps/">Search all ${items.length} apps</a> by what they do or what they replace.</p>
  </div>
</header>
<div class="wrap">
  <div class="av-layout">
    <aside class="av-side av-side-static" aria-label="Categories"><section class="av-sec" aria-labelledby="h-cat"><h2 id="h-cat">Category</h2>${catButtons('links', c.slug)}</section></aside>
    <section class="av-results" aria-label="${c.name}">
      <div class="av-rhead"><p class="av-count">${list.length} app${list.length === 1 ? '' : 's'}</p></div>
      ${lines(list, `No ${c.name.toLowerCase()} apps are listed yet.`)}
    </section>
  </div>
</div>`,
  }));
}

// The Weird Wing: fun, weird and delightful things, hung in rooms. Delight replaces usefulness here; nothing in it is ever a pick.
const placard = (i, h = 'h3') => html`
<div class="ww-placard">
  <div class="ww-ptop">${raw(`<${h}>`)}<a href="/p/${i.slug}/">${i.name}</a>${raw(`</${h}>`)}${funTag(i)}</div>
  <p class="ww-maker">by ${owner(i)} on ${hostLabel(i.repo)}</p>
  ${i.warning ? html`<p class="ww-warn">${i.warning}</p>` : ''}
  ${i.medium ? html`<dl><dt>Medium</dt><dd>${i.medium}</dd></dl>` : ''}
  ${i.vibe ? html`<div class="ww-vibe"><b>THE VIBE</b><q>${i.vibe}</q></div>` : ''}
  <p class="ww-what">${i.tagline}</p>
  <p class="ww-stars">★ ${fmtInt(i.stats.stars)} stars</p>
  <div class="ww-btns"><a class="ww-btn" href="${i.repo}" rel="noopener" target="_blank">See the code</a>${i.demo ? html`<a class="ww-btn alt" href="${i.demo}" rel="noopener" target="_blank">Try it</a>` : ''}</div>
</div>`;
const featured = wing.find((i) => i.demo && i.screenshots?.length) || wing.find((i) => i.screenshots?.length) || wing[0];
const rooms = ROOMS.map((r) => ({ ...r, list: wing.filter((i) => i.room === r.slug) })).filter((r) => r.list.length);
const wingSearch = (i) => [i.name, owner(i), i.medium, i.vibe, i.tagline, FUN[i.fun], ROOMS.find((r) => r.slug === i.room)?.name].filter(Boolean).join(' ').toLowerCase();
out('/weird-wing/', page({
  fullTitle: 'The Weird Wing: fun and delightfully weird vibe-coded projects · allvibed',
  og: { kind: 'plain', heading: 'The Weird Wing', sub: 'Fun, weird and delightful things people built by talking to an AI. Every exhibit is real, public code.' },
  path: '/weird-wing/', section: 'apps', full: true, noindex: wing.length === 0,
  description: 'Operating systems nobody asked for, AI making fun of AI, old things brought back and games starring unlikely heroes: open-source projects built with AI, for fun.',
  schema: [{ '@type': 'CollectionPage', name: 'The Weird Wing', url: abs('/weird-wing/'), mainEntity: itemList(wing) }, crumbs([['Apps', '/apps/'], ['The Weird Wing', '/weird-wing/']])],
  body: html`
<div class="wrap">
  <p class="ww-crumb"><a href="/apps/">Apps</a> / The Weird Wing</p>
  <section class="ww-hero" aria-labelledby="wing-title">
    <div>
      <span class="ww-mark">A wing of allvibed</span>
      <h1 id="wing-title">The Weird Wing</h1>
      <p class="ww-intro">Weird things belong here because they show how far plain-language coding can go, and because they are fun. Every exhibit is still real, public code you can read and run.</p>
      <div class="ww-search" role="search" aria-label="Search the Weird Wing" hidden data-js>
        <label for="wq">Search the wing</label>
        <div class="ww-sbox">${searchIcon}<input type="search" id="wq" autocomplete="off" spellcheck="false" placeholder="e.g. screensaver, game, OS, SAP" aria-describedby="wcount"><button class="ww-clear" id="wclear" type="button" aria-label="Clear search" hidden>${xIcon}</button></div>
        <div class="ww-srow"><span>Try:</span>${['operating system', 'game', 'terminal', 'Delightful'].map((t) => html`<button class="ww-ex" type="button">${t}</button>`)}</div>
        <p class="ww-count" id="wcount" aria-live="polite"><b>${wing.length}</b> exhibits in ${rooms.length} rooms</p>
      </div>
      <nav class="ww-roomlinks" aria-label="Rooms">${rooms.map((r) => html`<a href="#room-${r.slug}">${r.name}</a>`)}</nav>
    </div>
    ${featured ? html`<div class="ww-featured"><p class="ww-flabel">On the plinth this week</p><div class="ww-shot"><div class="ww-art">${wingArt(featured)}</div></div>${placard(featured, 'h2')}</div>` : ''}
  </section>
</div>
<div class="wrap"><div class="ww-empty" id="wempty" hidden><h2>Nothing in the wing matches that.</h2><p>Suggest it, or someone may build it.</p></div></div>
${rooms.map((r) => html`
<section class="ww-room" id="room-${r.slug}" aria-labelledby="h-${r.slug}"><div class="wrap">
  <div class="ww-wall"><h2 id="h-${r.slug}">${r.name}</h2><p>${r.wall}</p></div>
  <div class="ww-exhibits">${r.list.map((i) => html`<article class="ww-card" id="ex-${i.slug}" data-search="${wingSearch(i)}" data-room="${r.slug}"><div class="ww-shot"><div class="ww-art">${wingArt(i)}</div></div>${placard(i)}</article>`)}</div>
</div></section>`)}
<div class="wrap">
  <section class="ww-lobby" aria-label="House rules and nominations">
    <div>
      <h2>House rules for the Weird Wing</h2>
      <ol>
        <li>Still open source. The code is public and has a licence.</li>
        <li>Still really built with AI, and the maker says so.</li>
        <li>It must run. A joke that does not boot is just a README.</li>
        <li>Nothing harmful or mean. Odd is welcome; cruel is not.</li>
        <li>Jokes about AI are fine only if AI built them.</li>
        <li>No scores here. An exhibit is in the wing or it isn't; the small tag only says what kind of weird to expect.</li>
      </ol>
    </div>
    <div>
      <h2>Nominate something weird</h2>
      <p>Found a vibe-coded thing that made you laugh, wince or say "why would anyone"? Send it in. If it passes the house rules, it gets a placard and a room.</p>
      <p><a class="button" href="/submit/">Nominate an exhibit</a></p>
      <small>Your own project counts. So does your kid's, your dog's or your grandma's. Made one of these and want it changed or taken down? <a href="/contact/">Tell us</a>.</small>
    </div>
  </section>
</div>
<script src="/wing.js" defer></script>`,
}));

// Old addresses from the first version of the site.
writeFileSync(join(OUT, '_redirects'), '/new/ /apps/ 301\n/new /apps/ 301\n/picks/ /apps/ 301\n/picks /apps/ 301\n');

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

  const path = `/p/${i.slug}/`;
  const os = (i.tags?.platform || []).map((t) => TAG_LABELS[t] || t).join(', ');
  out(path, page({
    fullTitle: `${i.name}: ${i.tagline.replace(/\.$/, '')} · allvibed`,
    description: clip(`${i.tagline} Open source (${licenseLabel(s.license)}).${i.vibe ? ` The vibe: ${i.vibe}` : ''}`, 300),
    path, section: 'apps', type: 'article', published: `${i.added}T09:00:00Z`, modified: s.last_commit || undefined,
    og: { kind: 'listing', name: i.name, tagline: i.tagline, vibe: i.vibe, stars: s.stars, license: s.license && s.license !== 'NOASSERTION' ? s.license : null, pick: i.editors_pick },
    schema: [
      {
        '@type': 'SoftwareApplication', name: i.name, description: i.tagline, url: abs(path),
        applicationCategory: cat.name, ...(os ? { operatingSystem: os } : {}),
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, isAccessibleForFree: true,
        ...(s.license && s.license !== 'NOASSERTION' ? { license: `https://spdx.org/licenses/${s.license}.html` } : {}),
        author: { '@type': 'Person', name: i.author.name, ...(i.author.url ? { url: i.author.url } : {}) },
        sameAs: [i.repo, ...(i.demo ? [i.demo] : [])],
        ...(i.screenshots?.length ? { screenshot: i.screenshots.map((f) => abs(`/screenshots/${f}`)) } : {}),
        ...(s.last_commit ? { dateModified: s.last_commit } : {}),
        datePublished: i.added,
      },
      { '@type': 'SoftwareSourceCode', name: i.name, codeRepository: i.repo, url: i.repo, ...(s.license && s.license !== 'NOASSERTION' ? { license: `https://spdx.org/licenses/${s.license}.html` } : {}) },
      crumbs([['Apps', '/apps/'], [cat.name, `/c/${cat.slug}/`], [i.name, path]]),
    ],
    body: html`
<article class="listing">
  <p class="crumbs"><a href="/apps/">Apps</a> / ${i.room ? html`<a href="/weird-wing/#room-${i.room}">The Weird Wing</a>` : html`<a href="/c/${cat.slug}/">${cat.name}</a>`}</p>
  ${i.status === 'draft' ? html`<p class="notice">Draft: this listing is not public yet.</p>` : ''}
  ${i.vibe ? html`<blockquote class="vibe-big"><span class="vibe-label">The vibe</span><p>${i.vibe}</p></blockquote>` : ''}
  <div class="listing-head">${appIcon(i, 'lg')}<h1>${i.name}</h1></div>
  <p class="lede">${i.tagline}</p>
  <p class="chips">${tierTag(i)}${funTag(i)}${i.room ? html`<a class="tag tag-rep" href="/weird-wing/#ex-${i.slug}">In the Weird Wing</a>` : ''}${isUnmaintained(i) ? html`<span class="tag tag-warn">Unmaintained</span>` : ''}</p>
  ${i.warning ? html`<p class="notice">${i.warning}</p>` : ''}
  <p class="actions">
    <a class="button" href="${i.repo}" rel="noopener" target="_blank">View code on ${hostLabel(i.repo)} ${icons.arrow}</a>
    ${i.demo ? html`<a class="button ghost" href="${i.demo}" rel="noopener" target="_blank">Try the demo ${icons.arrow}</a>` : ''}
  </p>
  ${i.screenshots?.length ? html`<div class="shots">${i.screenshots.map((f) => html`<img src="/screenshots/${f}" alt="Screenshot of ${i.name}" loading="lazy">`)}</div>` : ''}
  <dl class="facts">
    ${fact('Stars', html`${starsLabel(i)}${s.forks != null ? html` · ${fmtNum(s.forks)} forks` : ''}`)}
    ${fact('Last commit', s.last_commit ? html`${ago(s.last_commit)} <span class="muted">(${fmtDate(s.last_commit)})</span>${isUnmaintained(i) ? html` <span class="chip chip-warn">Unmaintained</span>` : ''}` : 'Unknown')}
    ${fact('License', html`${licenseLabel(s.license)}${unclear ? html` <span class="muted">(check the repo)</span>` : ''}`)}
    ${fact('How it was built', i.built ? html`${BUILT[i.built].label} <span class="muted">${BUILT[i.built].help}</span>` : html`Built with AI <span class="muted">The maker hasn't told us how yet.</span>`)}
    ${fact('Setup', i.setup ? SETUP[i.setup] : 'Not checked yet')}
    ${fact('Replaces', (i.replaces || []).join(', '))}
    ${fact('Medium', i.medium)}
    ${fact('Paid services', i.paid_services || 'None needed')}
    ${fact('Platform', tagRow('platform'))}
    ${fact('Built with', tagRow('built_with'))}
    ${fact('Needs', tagRow('needs'))}
    ${fact('Made by', i.author.url ? html`<a href="${i.author.url}" rel="noopener">${i.author.name}</a>` : i.author.name)}
    ${fact('Category', html`<a href="/c/${cat.slug}/">${cat.name}</a>`)}
    ${fact('Added', fmtDate(i.added))}
    ${fact('Secret scan', scanText)}
  </dl>
  <p class="notice">${i.editors_pick
    ? 'An allvibed pick: a person checked it against the rules and the maker said yes.'
    : 'New, not reviewed: it passed our automatic checks (open source, built with AI, recent commits, secret scan), but nobody at allvibed has reviewed it by hand yet.'} Read the code before you run it, especially anything that touches your accounts or data.</p>
  ${i.editors_pick ? '' : html`<p class="fine">Made this? We wrote the description from your README. <a href="mailto:${SITE.contact}?subject=${encodeURIComponent(`About my listing: ${i.name}`)}">Tell us</a> your own vibe line, a correction, or if you'd rather not be listed, and we'll fix it.</p>`}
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
  fullTitle: 'How to vibe code useful software: the six rules · allvibed',
  og: { kind: 'plain', heading: 'How to vibe code useful software: the six rules', sub: 'Open source, one clear job, a README a stranger can follow, maintained and clean.' },
  path: '/rules/', section: 'rules', type: 'article',
  description: 'What counts as vibe-coded, and six rules for building useful software with AI instead of slop: open source, one clear job, a README a stranger can follow, maintained and clean.',
  schema: [{ '@type': 'Article', headline: 'The six rules for vibe coding useful software', url: abs('/rules/'), author: { '@id': ORG['@id'] }, publisher: { '@id': ORG['@id'] } }],
  body: html`
<section class="page-head">
  <p class="kicker">Build it the useful way</p>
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
  <p>The directory has two shelves. <strong>New</strong> apps have passed the automatic checks and are listed straight away, marked "New, not reviewed". <strong>allvibed picks</strong> have also been reviewed by a person against all six rules, and the maker has said yes. Every listed project is rechecked every day. The checks look at the license, the README, the last commit and whether the repo is archived, and run <a href="https://github.com/gitleaks/gitleaks" rel="noopener">Gitleaks</a> for leaked keys. A failed secret scan or a deleted repo hides the listing until it's fixed. No commit for 12 months adds an "unmaintained" label.</p>
  <h2>Show you follow the rules</h2>
  <p>Listed projects can add this badge to their README: <img src="/badge.svg" alt="Listed on allvibed" width="128" height="20"></p>
</section>`,
}));

// About
out('/about/', page({
  title: 'About', path: '/about/', fullTitle: 'About allvibed: a directory against AI slop',
  description: 'Why allvibed exists: to show the useful side of software built with AI, open source and checked against six public rules.',
  schema: [{ '@type': 'AboutPage', url: abs('/about/'), about: { '@id': ORG['@id'] } }],
  body: html`
<section class="page-head"><h1>About allvibed</h1></section>
<section class="prose">
  <p>AI now writes a lot of software, and much of it is slop: no clear purpose, a README that doesn't get a stranger running, leaked keys, abandoned after a week. Some of it is the opposite: small, useful tools that someone built because they felt something should exist, and then looked after.</p>
  <p>allvibed collects the second kind. Every listing is open source, does one job and meets <a href="/rules/">six public rules</a>. You can run it today or fork it and make it yours. Builders can use the rules as a checklist before they start.</p>
  <p>Listings open with <strong>The vibe</strong>: the feeling that started it. New apps are listed once they pass our automatic checks, with a description we write from their README, and makers can correct it or ask us to take it down at any time. allvibed picks are reviewed by a person, and we ask the maker before a project becomes one.</p>
  <p>Some things are listed just because they're delightful. They live in <a href="/weird-wing/">the Weird Wing</a>, where delight counts instead of usefulness. They're never picks.</p>
  <p>The site itself is open source. Every listing is a small file in <a href="${SITE.repo}" rel="noopener">our GitHub repo</a>, so anyone can see how it's run and suggest a fix.</p>
  <p>Get in touch at <a href="mailto:${SITE.contact}">${SITE.contact}</a>.</p>
</section>`,
}));

// Contact, sponsors, donate
out('/contact/', page({
  title: 'Contact', path: '/contact/', description: `Contact allvibed: questions, corrections, takedowns or a tool we should see. Write to ${SITE.contact}.`,
  schema: [{ '@type': 'ContactPage', url: abs('/contact/') }],
  body: html`
<section class="page-head"><h1>Contact</h1><p class="lede">Questions, corrections or a tool we should see: write to <a href="mailto:${SITE.contact}">${SITE.contact}</a>.</p></section>
<section class="prose">
  <h2>The quickest way for some things</h2>
  <ul>
    <li><strong>Suggest a tool:</strong> use the <a href="/submit/">submit form</a>.</li>
    <li><strong>Something wrong on a listing:</strong> use the "Report a problem" link at the bottom of its page.</li>
    <li><strong>Your project is listed and you want it changed or taken down:</strong> email us from the address on your repo, or open an issue on <a href="${SITE.repo}" rel="noopener">GitHub</a>.</li>
  </ul>
</section>`,
}));
out('/sponsors/', page({
  title: 'Sponsors', path: '/sponsors/',
  description: 'Reach people who build and use open-source tools made with AI.',
  body: html`
<section class="page-head"><h1>Sponsor allvibed</h1><p class="lede">Reach people who build and run open-source tools made with AI, in a newsletter they chose to get.</p></section>
<section class="prose">
  <p>Each Friday issue has one sponsor slot, clearly marked, near the top. We only take sponsors whose product our readers would find useful, and we never sell or share the mailing list.</p>
  <p>Interested? Write to <a href="mailto:${SITE.contact}?subject=Sponsoring%20allvibed">${SITE.contact}</a> and we'll send current reader numbers and dates.</p>
</section>`,
}));
out('/donate/', page({
  title: 'Support allvibed', path: '/donate/', description: 'Support allvibed: it pays for hosting and the time it takes to check every tool by hand.',
  body: html`
<section class="page-head"><h1>Support allvibed</h1><p class="lede">allvibed is free, has no ads and no tracking. Your support pays for hosting and the time it takes to check every tool by hand.</p></section>
<section class="prose">
  ${SITE.stripe || SITE.donate
    ? html`<p class="actions">
    ${SITE.stripe ? html`<a class="button" href="${SITE.stripe}" rel="noopener">Support with a card ${icons.arrow}</a>` : ''}
    ${SITE.donate ? html`<a class="button ghost" href="${SITE.donate}" rel="noopener">Sponsor on GitHub ${icons.arrow}</a>` : ''}
  </p>
  <p class="muted">Pick any amount. allvibed isn't a registered charity, so support isn't tax-deductible.</p>`
    : html`<p>Support opens soon. Until then, the best way to help is to <a href="/issues/">subscribe</a>, share an issue with a friend, or <a href="/submit/">suggest a tool</a>.</p>`}
  <p>Free ways to help: <a href="/issues/">subscribe</a>, share an issue with a friend, or <a href="/submit/">suggest a tool</a>.</p>
</section>`,
}));

// Submit
out('/submit/', page({
  title: 'Submit a project', path: '/submit/', section: 'submit',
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
  title: 'Thanks', path: '/thanks/', noindex: true,
  body: html`
<section class="page-head" data-thanks>
  <h1 data-for="subscribed">You're on the list</h1>
  <h1 data-for="submitted" hidden>Thanks, it's in the queue</h1>
  <p class="lede" data-for="subscribed">You'll get the new tools once a week.</p>
  <p class="lede" data-for="submitted" hidden>We'll review it against the rules and get back to you within 7 days.</p>
  <p><a href="/apps/">Browse the apps</a></p>
</section>`,
}));
out('/oops/', page({
  title: 'Something went wrong', path: '/oops/', noindex: true,
  body: html`<section class="page-head"><h1>That didn't go through</h1><p class="lede" id="oops-reason">Please check the form and try again.</p><p><a href="/submit/">Back to the form</a> or <a href="${SITE.repo}/issues/new?template=submit-listing.yml" rel="noopener">submit on GitHub</a>.</p></section>`,
}));
out('/privacy/', page({
  title: 'Privacy policy', path: '/privacy/', description: 'allvibed has no ads and no cookies. We count visits with cookieless Cloudflare Web Analytics. What we store for the newsletter and submissions.',
  body: html`
<section class="page-head"><h1>Privacy</h1></section>
<section class="prose">
  <p>allvibed has no ads and no cookies of its own.</p>
  <h2>Visit counts</h2>
  <p>We count visits with Cloudflare Web Analytics, so we know which pages people read and where they come from. It sets no cookies, doesn't fingerprint your browser and doesn't follow you to other sites. We only see totals, never who you are.</p>
  <h2>Newsletter</h2>
  <p>When you subscribe, we store your email address and the date you signed up, and use them only to send the weekly email. We never sell or share the list. To leave, use the link in any email or write to <a href="mailto:${SITE.contact}">${SITE.contact}</a> and we'll delete your address.</p>
  <h2>Submissions</h2>
  <p>A submission becomes a public issue in our GitHub repo. Your contact details are not published: we keep them only to talk to you about the submission.</p>
  <h2>Hosting</h2>
  <p>The site runs on Cloudflare. Cloudflare processes basic request data, such as IP addresses, to serve and protect the site. ${turnstileKey ? 'Forms use Cloudflare Turnstile to stop spam.' : ''}</p>
</section>`,
}));
out('/404.html', page({
  title: 'Not found', path: '/404.html', noindex: true,
  body: html`<section class="page-head"><h1>Nothing here</h1><p class="lede">That page doesn't exist, or the listing was taken down. <a href="/apps/">Browse the apps</a>.</p></section>`,
}));

// Data outputs
const publicItem = (i) => ({
  slug: i.slug, name: i.name, tagline: i.tagline, vibe: i.vibe, built: i.built, repo: i.repo, demo: i.demo ?? null,
  author: i.author, category: i.category, tags: i.tags ?? {}, setup: i.setup, paid_services: i.paid_services ?? null,
  editors_pick: i.editors_pick, fun: i.fun ?? null, room: i.room ?? null, replaces: i.replaces ?? [], added: i.added, url: `${SITE.url}/p/${i.slug}/`,
  stars: i.stats.stars ?? null, forks: i.stats.forks ?? null, license: i.stats.license ?? null,
  last_commit: i.stats.last_commit ?? null, unmaintained: Boolean(isUnmaintained(i)),
});
writeFileSync(join(OUT, 'listings.json'), JSON.stringify({
  generated: now.toISOString(), categories: CATEGORIES.map(({ slug, name }) => ({ slug, name })), listings: items.map(publicItem),
}, null, 2));

// RSS: newsletter issues and new listings, newest first.
const feedItems = [
  ...issues.map((x) => ({
    title: `Issue ${x.number}: ${x.title}`, path: `/issues/${x.number}/`, date: `${x.date}T09:00:00Z`, category: 'Newsletter', text: x.summary,
  })),
  ...items.map((i) => ({
    title: `${i.name}: ${i.tagline}`, path: `/p/${i.slug}/`, date: `${i.added}T09:00:00Z`, category: catBySlug[i.category].name, text: i.vibe ? `The vibe: ${i.vibe}` : i.tagline,
  })),
].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 50);
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>allvibed</title>
<link>${SITE.url}/</link>
<atom:link href="${SITE.url}/feed.xml" rel="self" type="application/rss+xml"/>
<description>${esc(SITE.promise)}</description>
<language>en</language>
${feedItems.map((f) => `<item>
  <title>${esc(f.title)}</title>
  <link>${abs(f.path)}</link>
  <guid isPermaLink="true">${abs(f.path)}</guid>
  <pubDate>${new Date(f.date).toUTCString()}</pubDate>
  <category>${esc(f.category)}</category>
  <description>${esc(f.text)}</description>
</item>`).join('\n')}
</channel>
</rss>
`;
writeFileSync(join(OUT, 'feed.xml'), rss);

// Sitemap: every indexable page, with the date its content last changed where we know it.
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);
const latestDate = (...ds) => ds.filter(Boolean).sort().at(-1) || null;
const newestListing = latestDate(...items.map((i) => i.added));
const newestIssue = issues[0]?.date || null;
const sitemap = [
  ['/', latestDate(newestIssue, newestListing)],
  ['/apps/', newestListing],
  ['/weird-wing/', latestDate(...wing.map((i) => i.added))],
  ['/issues/', newestIssue],
  ...issues.map((x) => [`/issues/${x.number}/`, x.date]),
  ...CATEGORIES.map((c) => [`/c/${c.slug}/`, latestDate(...byCategory[c.slug].map((i) => i.added))]),
  ...items.map((i) => [`/p/${i.slug}/`, latestDate(i.added, day(i.stats.fetched_at))]),
  ['/rules/'], ['/about/'], ['/submit/'], ['/contact/'], ['/sponsors/'], ['/donate/'], ['/privacy/'],
].filter(([u]) => !noindexPaths.has(u));
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map(([u, d]) => `<url><loc>${abs(u)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);

// Preview builds must never be indexed. Crawling stays allowed so search engines can see the noindex.
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\n${includeDrafts ? '' : `\nSitemap: ${SITE.url}/sitemap.xml\n`}`);
if (includeDrafts) {
  writeFileSync(join(OUT, '_headers'), `${readFileSync(join(OUT, '_headers'), 'utf8').trimEnd()}\n\n/*\n  X-Robots-Tag: noindex\n`);
}

// llms.txt: a plain summary for AI assistants and AI search (https://llmstxt.org).
writeFileSync(join(OUT, 'llms.txt'), `# ${SITE.name}

> ${SITE.promise} A weekly newsletter and a hand-picked directory of open-source vibe-coded apps: software built with AI, steered in plain language, that meets six public rules.

Every listing is open source (OSI license), was built with AI, has had a commit in the last 12 months, and is secret-scanned daily. New listings passed automatic checks; allvibed picks were also reviewed by a person with the maker's consent. Fun and weird projects live in the Weird Wing (${abs('/weird-wing/')}).

## Main pages
- [Apps](${abs('/apps/')}): the whole directory, by category
- [The six rules](${abs('/rules/')}): what counts as vibe-coded and what every listing must meet
- [Newsletter](${abs('/issues/')}): weekly issues
- [Submit a project](${abs('/submit/')})

## Categories
${CATEGORIES.map((c) => `- [${c.name}](${abs(`/c/${c.slug}/`)}): ${c.blurb}`).join('\n')}

## Listings
${items.length ? items.map((i) => `- [${i.name}](${abs(`/p/${i.slug}/`)}): ${i.tagline}`).join('\n') : '- None yet. The first tools are listed once their makers agree.'}

## Data
- [listings.json](${abs('/listings.json')}): every listing as JSON
- [RSS](${abs('/feed.xml')})
`);

// Share images: one PNG per indexable page, plus the default.
mkdirSync(join(OUT, 'og'), { recursive: true });
for (const [file, spec] of ogJobs) writeFileSync(join(OUT, 'og', `${file}.png`), await renderOg(spec));

console.log(`Built ${items.length} listing(s)${includeDrafts ? ' (drafts included)' : ''} into dist/.`);
