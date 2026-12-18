// Shared helpers: categories, listing loading and validation.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const LISTINGS_DIR = join(ROOT, 'listings');
export const STATS_FILE = join(ROOT, 'data', 'stats.json');

export const SITE = {
  name: 'allvibed',
  url: 'https://allvibed.com',
  promise: 'Open-source tools built with AI that do one job well. Run them or fork them today.',
  repo: 'https://github.com/allvibed-hq/allvibed',
  contact: 'hello@allvibed.com',
  // Set to the GitHub Sponsors page once it is switched on, e.g. 'https://github.com/sponsors/allvibed-hq'.
  // Set to 'https://github.com/sponsors/allvibed-hq' once GitHub approves the Sponsors profile.
  donate: '',
  // Stripe Payment Link where supporters choose the amount (cards, Apple Pay, Google Pay).
  stripe: 'https://buy.stripe.com/eVq4gs3u73fRfKO0AUgEg00',
};

export const CATEGORIES = [
  { slug: 'productivity-and-work', seo_title: 'Open-source productivity apps built with AI', name: 'Productivity and work', blurb: 'Tasks, notes, calendars, reports, team bots and internal tools', icon: '✅' },
  { slug: 'home-and-self-hosted', seo_title: 'Self-hosted and home automation apps built with AI', name: 'Home and self-hosted', blurb: 'Home automation, home dashboards, media servers, network tools', icon: '🏠' },
  { slug: 'developer-tools', seo_title: 'Open-source developer tools built with AI', name: 'Developer tools', blurb: 'CLIs, editor extensions, code review and testing helpers', icon: '🛠️' },
  { slug: 'ai-agents-and-assistants', seo_title: 'Open-source AI agents, MCP servers and assistants', name: 'AI agents and assistants', blurb: 'MCP servers, chat bots, agent setups, local LLM front ends', icon: '🤖' },
  { slug: 'automations-and-workflows', seo_title: 'Open-source automations and n8n workflows built with AI', name: 'Automations and workflows', blurb: 'n8n and Make workflows, scheduled scripts, extensions that automate chores', icon: '⚙️' },
  { slug: 'money-and-data', seo_title: 'Open-source budgeting and data tools built with AI', name: 'Money and data', blurb: 'Budgeting, expenses, invoices, data collection and dashboards', icon: '📊' },
  { slug: 'media-and-creativity', seo_title: 'Open-source image, audio and video tools built with AI', name: 'Media and creativity', blurb: 'Image, audio, video and writing tools', icon: '🎨' },
  { slug: 'life-learning-and-fun', seo_title: 'Open-source apps for health, learning and fun, built with AI', name: 'Life, learning and fun', blurb: 'Health, habits, recipes, study aids, small games and toys', icon: '🌱' },
];

export const BUILT = {
  'vibe-coded': { label: 'Vibe-coded', help: 'AI wrote it. The author tested it but did not review the code.' },
  'ai-built-reviewed': { label: 'AI-built, reviewed', help: 'AI wrote it, and the author read and understood the code.' },
  'ai-assisted': { label: 'AI-assisted', help: 'The author wrote parts by hand, with AI help on the rest.' },
};

export const SETUP = {
  'one-click': 'One click',
  easy: 'Easy',
  'some-setup': 'Some setup',
  technical: 'Technical',
};

export const TAGS = {
  platform: ['web', 'cli', 'mac', 'windows', 'linux', 'android', 'ios', 'self-hosted', 'desktop', 'mobile', 'browser-extension', 'plugin'],
  built_with: ['claude-code', 'cursor', 'copilot', 'lovable', 'bolt', 'replit', 'v0', 'codex', 'windsurf', 'other'],
  needs: ['paid-api-key', 'free-api-key', 'docker', 'nothing-extra'],
};

export const TAG_LABELS = {
  web: 'Web', mac: 'Mac', windows: 'Windows', linux: 'Linux', android: 'Android', ios: 'iPhone', desktop: 'Desktop', mobile: 'Mobile', cli: 'CLI', 'browser-extension': 'Browser extension',
  'self-hosted': 'Self-hosted', plugin: 'Plugin',
  'claude-code': 'Claude Code', cursor: 'Cursor', copilot: 'Copilot', lovable: 'Lovable', bolt: 'Bolt',
  replit: 'Replit', v0: 'v0', codex: 'Codex', windsurf: 'Windsurf', other: 'Other',
  'paid-api-key': 'Paid API key', 'free-api-key': 'Free API key', docker: 'Docker', 'nothing-extra': 'Nothing extra',
};

export const STATUSES = ['draft', 'listed', 'hidden'];

// The Apps page's "Runs on" buttons, and the platform tags each one covers.
export const RUNS_ON = [
  { key: 'browser', label: 'Browser', tags: ['web', 'browser-extension'] },
  { key: 'terminal', label: 'Terminal', tags: ['cli'] },
  { key: 'mac', label: 'Mac', tags: ['mac'] },
  { key: 'windows', label: 'Windows', tags: ['windows'] },
  { key: 'linux', label: 'Linux', tags: ['linux'] },
  { key: 'android', label: 'Android', tags: ['android'] },
  { key: 'iphone', label: 'iPhone', tags: ['ios'] },
  { key: 'server', label: 'Own server', tags: ['self-hosted'] },
];

// Setup effort, grouped for the Apps page's Easy / Medium / Any control.
export const SETUP_EFFORT = { 'one-click': 1, easy: 1, 'some-setup': 2, technical: 3 };

// Fun, weird and delightful things. A tagged listing sits on the "Just for fun" shelf and is never an allvibed pick.
export const FUN = { fun: 'Fun', weird: 'Weird', delightful: 'Delightful' };

// Rooms of the Weird Wing (/weird-wing/). A listing with a fun tag can hang in one room.
export const ROOMS = [
  { slug: 'os', name: 'Operating systems nobody asked for', wall: 'An operating system used to take a team and a few years. Each of these took one person, a long conversation and some stubbornness. None will replace your laptop. Every one of them boots.' },
  { slug: 'ai', name: 'AI, making fun of AI', wall: 'Satire about AI is allowed in this wing on one condition: the AI had to build the joke about itself. Each of these was vibe coded by the thing it is teasing.' },
  { slug: 'old', name: 'Old things, brought back', wall: 'Screensavers, text adventures, a crackling log, cable TV. Some people miss things that the world moved on from, and now they can simply ask for them back.' },
  { slug: 'heroes', name: 'Unlikely heroes', wall: 'A 72-year-old grandma, a very small Serbian town, a dog at the keyboard and a cat with a philosophy. Games starring characters no studio would ever pitch.' },
  { slug: 'kids', name: 'Made with kids', wall: 'In this room the vibe came from someone under ten. A grown-up held the keyboard, mostly. The ideas are theirs.' },
];

// OSI-approved licenses we expect to see most. Anything else gets a warning for the curator, not a failure.
export const OSI_LICENSES = new Set([
  'MIT', 'Apache-2.0', 'GPL-2.0', 'GPL-2.0-only', 'GPL-2.0-or-later', 'GPL-3.0', 'GPL-3.0-only', 'GPL-3.0-or-later',
  'AGPL-3.0', 'AGPL-3.0-only', 'AGPL-3.0-or-later', 'LGPL-2.1', 'LGPL-2.1-only', 'LGPL-2.1-or-later', 'LGPL-3.0',
  'LGPL-3.0-only', 'LGPL-3.0-or-later', 'BSD-2-Clause', 'BSD-3-Clause', 'MPL-2.0', 'ISC', 'Unlicense', '0BSD',
  'EPL-2.0', 'Zlib', 'BSL-1.0', 'EUPL-1.2', 'Artistic-2.0', 'OSL-3.0', 'CDDL-1.0', 'MS-PL',
]);

const REPO_RE = /^https:\/\/(github\.com|gitlab\.com|codeberg\.org)\/([A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)+?)\/?$/;

/** Parse a repository URL into { host, path, owner, name }. Returns null when unsupported. */
export function parseRepo(url) {
  const m = REPO_RE.exec(String(url || '').trim());
  if (!m) return null;
  const host = m[1];
  const path = m[2].replace(/\.git$/, '');
  const parts = path.split('/');
  if (host !== 'gitlab.com' && parts.length !== 2) return null;
  return { host, path, owner: parts[0], name: parts[parts.length - 1] };
}

const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isHttps = (v) => typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/.test(v);

/**
 * Validate one listing object. Returns { errors, warnings }.
 * Errors block a merge; warnings are for the curator to look at.
 */
export function validateListing(item, slug) {
  const errors = [];
  const warnings = [];
  const need = (cond, msg) => { if (!cond) errors.push(msg); };

  need(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug), `file name "${slug}" must be lowercase words joined by dashes`);
  need(typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 60, 'name is required (max 60 characters)');
  need(typeof item.tagline === 'string' && item.tagline.trim().length > 0, 'tagline is required');
  if (typeof item.tagline === 'string' && item.tagline.length > 100) errors.push(`tagline is ${item.tagline.length} characters; keep it under 100`);
  // New listings may wait for their vibe line; an allvibed pick always has one.
  if (item.vibe != null || item.editors_pick) need(typeof item.vibe === 'string' && item.vibe.trim().length >= 20, 'vibe is required for a pick: one or two sentences on the feeling that started it');
  if (typeof item.vibe === 'string' && item.vibe.length > 320) errors.push('vibe is too long; keep it to one or two sentences (max 320 characters)');
  // How it was built comes from the maker, so a New listing may leave it out until they confirm.
  if (item.built != null || item.editors_pick) need(Object.hasOwn(BUILT, item.built), `built must be one of: ${Object.keys(BUILT).join(', ')}`);
  need(parseRepo(item.repo), 'repo must be a https URL to a GitHub, GitLab or Codeberg repository');
  if (item.demo != null) need(isHttps(item.demo), 'demo must be a https URL');
  if (item.screenshots != null) {
    need(Array.isArray(item.screenshots), 'screenshots must be a list of file names');
    for (const s of item.screenshots || []) {
      need(typeof s === 'string' && /^[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp)$/i.test(s), `screenshot "${s}" must be a png, jpg or webp file name`);
      if (typeof s === 'string' && !existsSync(join(LISTINGS_DIR, 'screenshots', s))) errors.push(`screenshot "${s}" is not in listings/screenshots/`);
    }
  }
  if (item.icon != null) {
    need(typeof item.icon === 'string' && /^[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp|svg)$/i.test(item.icon), `icon "${item.icon}" must be a png, jpg, webp or svg file name`);
    if (typeof item.icon === 'string' && !existsSync(join(LISTINGS_DIR, 'icons', item.icon))) errors.push(`icon "${item.icon}" is not in listings/icons/`);
  }
  need(item.author && typeof item.author.name === 'string' && item.author.name.trim(), 'author.name is required');
  if (item.author?.url != null) need(isHttps(item.author.url), 'author.url must be a https URL');
  need(CATEGORIES.some((c) => c.slug === item.category), `category must be one of: ${CATEGORIES.map((c) => c.slug).join(', ')}`);

  const tags = item.tags || {};
  for (const [group, allowed] of Object.entries(TAGS)) {
    const vals = tags[group] ?? [];
    if (!Array.isArray(vals)) { errors.push(`tags.${group} must be a list`); continue; }
    for (const v of vals) if (!allowed.includes(v)) errors.push(`tags.${group} has "${v}"; allowed: ${allowed.join(', ')}`);
  }
  for (const k of Object.keys(tags)) if (!Object.hasOwn(TAGS, k)) errors.push(`unknown tag group "${k}"`);

  // Setup can stay unchecked on a New listing; a pick says how hard it is.
  if (item.setup != null || item.editors_pick) need(Object.hasOwn(SETUP, item.setup), `setup must be one of: ${Object.keys(SETUP).join(', ')}`);
  if (item.fun != null) need(Object.hasOwn(FUN, item.fun), `fun must be one of: ${Object.keys(FUN).join(', ')}`);
  if (item.fun != null && item.editors_pick) errors.push('a fun, weird or delightful listing is never an allvibed pick');
  if (item.room != null) {
    need(ROOMS.some((r) => r.slug === item.room), `room must be one of: ${ROOMS.map((r) => r.slug).join(', ')}`);
    need(item.fun != null, 'a Weird Wing room needs a fun tag (fun, weird or delightful)');
  }
  if (item.medium != null) need(typeof item.medium === 'string' && item.medium.length <= 80, 'medium must be short text (max 80 characters)');
  if (item.warning != null) need(typeof item.warning === 'string' && item.warning.length <= 200, 'warning must be short text (max 200 characters)');
  if (item.replaces != null) need(Array.isArray(item.replaces) && item.replaces.every((r) => typeof r === 'string' && r.trim()), 'replaces must be a list of product names');
  if (item.paid_services != null) need(typeof item.paid_services === 'string', 'paid_services must be text');
  need(typeof item.editors_pick === 'boolean', 'editors_pick must be true or false');
  need(isDate(String(item.added ?? '')), 'added must be a date like 2027-01-05');
  need(STATUSES.includes(item.status), `status must be one of: ${STATUSES.join(', ')}`);

  if (item.scan_reviewed != null) {
    const r = item.scan_reviewed;
    need(r && Number.isInteger(r.findings) && r.findings >= 0, 'scan_reviewed.findings must be the number of findings you checked');
    need(r && isDate(String(r.date ?? '')), 'scan_reviewed.date must be a date like 2027-01-05');
    need(r && typeof r.note === 'string' && r.note.trim().length >= 10, 'scan_reviewed.note must say why the findings are not real secrets');
  }

  // New listings go live after the automatic checks. An allvibed pick needs the maker's yes first.
  if (item.status === 'listed' && item.editors_pick) {
    need(item.consent && (isHttps(item.consent) || isDate(String(item.consent))),
      'consent is required before a pick goes live: a link to the author\'s yes, or the date they agreed');
    if (!item.screenshots?.length && !item.demo) errors.push('a pick needs a screenshot or a demo link');
  }
  if (item.status === 'listed' && !item.screenshots?.length) warnings.push('no screenshot yet');

  const known = new Set(['name', 'tagline', 'vibe', 'built', 'repo', 'demo', 'screenshots', 'icon', 'author', 'category', 'tags',
    'setup', 'paid_services', 'editors_pick', 'added', 'status', 'consent', 'notes', 'scan_reviewed', 'slug', 'file',
    'fun', 'room', 'medium', 'warning', 'replaces']);
  for (const k of Object.keys(item)) if (!known.has(k)) errors.push(`unknown field "${k}"`);
  return { errors, warnings };
}

/** Load every listing file. Each item gets slug and file. */
export function loadListings() {
  if (!existsSync(LISTINGS_DIR)) return [];
  return readdirSync(LISTINGS_DIR)
    .filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'))
    .sort()
    .map((f) => {
      const file = join(LISTINGS_DIR, f);
      const data = YAML.parse(readFileSync(file, 'utf8'), { prettyErrors: true }) ?? {};
      // YAML turns bare dates into strings with the default schema, but be defensive.
      if (data.added instanceof Date) data.added = data.added.toISOString().slice(0, 10);
      if (data.scan_reviewed?.date instanceof Date) data.scan_reviewed.date = data.scan_reviewed.date.toISOString().slice(0, 10);
      if (data.consent instanceof Date) data.consent = data.consent.toISOString().slice(0, 10);
      return { ...data, slug: basename(f).replace(/\.ya?ml$/, ''), file };
    });
}

export function loadStats() {
  if (!existsSync(STATS_FILE)) return {};
  return JSON.parse(readFileSync(STATS_FILE, 'utf8'));
}

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Secret-scan findings beyond the number a curator has checked and marked as false alarms. */
export function unreviewedFindings(item, stats) {
  if (stats?.scan?.status !== 'leaks') return 0;
  return Math.max(0, (stats.scan.findings ?? 1) - (item.scan_reviewed?.findings ?? 0));
}

/** Whether a listing should be shown, given its stats. */
export function visibility(item, stats, { includeDrafts = false } = {}) {
  if (item.status === 'hidden') return { show: false, reason: 'hidden by curator' };
  if (item.status === 'draft' && !includeDrafts) return { show: false, reason: 'draft' };
  if (stats?.missing) return { show: false, reason: 'repository not found' };
  if (unreviewedFindings(item, stats) > 0) return { show: false, reason: 'secret scan found possible leaked keys' };
  return { show: true };
}

export const ISSUES_DIR = join(ROOT, 'issues');

/** Check one newsletter issue. */
export function validateIssue(issue, file) {
  const errors = [];
  const need = (ok, msg) => { if (!ok) errors.push(msg); };
  need(Number.isInteger(issue.number) && issue.number > 0, 'number must be a whole number from 1');
  need(typeof issue.title === 'string' && issue.title.trim(), 'title is required');
  if (typeof issue.title === 'string' && issue.title.length > 60) errors.push(`title is ${issue.title.length} characters; keep it under 60`);
  need(isDate(String(issue.date ?? '')), 'date must be a date like 2027-01-05');
  need(typeof issue.summary === 'string' && issue.summary.trim(), 'summary is required: one sentence for the front page');
  need(typeof issue.intro === 'string' && issue.intro.trim(), 'intro is required');
  if (issue.timeline != null) {
    need(Array.isArray(issue.timeline), 'timeline must be a list');
    for (const t of issue.timeline || []) {
      need(t && t.when && t.title, 'each timeline step needs when and title');
      need(t && ['done', 'now', 'next'].includes(t.state), 'timeline state must be done, now or next');
    }
  }
  if (issue.apps != null) need(Array.isArray(issue.apps), 'apps must be a list of listing slugs');
  if (issue.queue != null) need(Array.isArray(issue.queue), 'queue must be a list of listing slugs');
  for (const slug of issue.queue || []) if (!existsSync(join(LISTINGS_DIR, `${slug}.yml`))) errors.push(`queue: no listing called "${slug}"`);
  if (issue.weird != null) {
    need(issue.weird && typeof issue.weird.app === 'string', 'weird needs app: the slug of the weird one');
    if (issue.weird?.app && !existsSync(join(LISTINGS_DIR, `${issue.weird.app}.yml`))) errors.push(`weird: no listing called "${issue.weird.app}"`);
  }
  if (issue.note != null) need(typeof issue.note === 'string', 'note must be text');
  for (const slug of issue.apps || []) if (!existsSync(join(LISTINGS_DIR, `${slug}.yml`))) errors.push(`apps: no listing called "${slug}"`);
  need(['draft', 'published'].includes(issue.status), 'status must be draft or published');
  return errors.map((e) => `${file}: ${e}`);
}

/** Load every newsletter issue, newest first. */
export function loadIssues() {
  if (!existsSync(ISSUES_DIR)) return [];
  return readdirSync(ISSUES_DIR)
    .filter((f) => f.endsWith('.yml'))
    .map((f) => {
      const data = YAML.parse(readFileSync(join(ISSUES_DIR, f), 'utf8')) ?? {};
      if (data.date instanceof Date) data.date = data.date.toISOString().slice(0, 10);
      return { ...data, file: f };
    })
    .sort((a, b) => b.number - a.number);
}
