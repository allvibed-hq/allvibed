// Refreshes stars, forks, license, last commit and archived state for every listing.
// Writes data/stats.json and keeps the secret-scan results already there.
// Env: GITHUB_TOKEN (recommended; without it GitHub allows 60 requests an hour).
import { writeFileSync } from 'node:fs';
import { loadListings, loadStats, parseRepo, STATS_FILE } from './lib.mjs';

const GH_TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const UA = 'allvibed-refresh (+https://allvibed.com)';

const GITLAB_LICENSES = {
  mit: 'MIT', 'apache-2.0': 'Apache-2.0', 'gpl-3.0': 'GPL-3.0', 'gpl-2.0': 'GPL-2.0', 'agpl-3.0': 'AGPL-3.0',
  'lgpl-3.0': 'LGPL-3.0', 'lgpl-2.1': 'LGPL-2.1', 'bsd-3-clause': 'BSD-3-Clause', 'bsd-2-clause': 'BSD-2-Clause',
  'mpl-2.0': 'MPL-2.0', isc: 'ISC', unlicense: 'Unlicense', 'epl-2.0': 'EPL-2.0',
};

class NotFound extends Error {}

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json', ...headers } });
  if (res.status === 404 || res.status === 410 || res.status === 451) throw new NotFound(`${res.status} ${url}`);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.json();
}

async function github({ path }) {
  const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(GH_TOKEN ? { Authorization: `Bearer ${GH_TOKEN}` } : {}) };
  const r = await getJson(`https://api.github.com/repos/${path}`, h);
  let last = r.pushed_at;
  try {
    const commits = await getJson(`https://api.github.com/repos/${path}/commits?per_page=1&sha=${encodeURIComponent(r.default_branch)}`, h);
    last = commits[0]?.commit?.committer?.date || last;
  } catch (err) {
    if (!(err instanceof NotFound)) console.warn(`  ! could not read commits for ${path}: ${err.message}`);
  }
  return {
    stars: r.stargazers_count, forks: r.forks_count, license: r.license?.spdx_id ?? null,
    last_commit: last, archived: r.archived, description: r.description ?? null,
    moved_to: r.full_name.toLowerCase() !== path.toLowerCase() ? `https://github.com/${r.full_name}` : undefined,
  };
}

async function gitlab({ path }) {
  const r = await getJson(`https://gitlab.com/api/v4/projects/${encodeURIComponent(path)}?license=true`);
  const key = r.license?.key;
  return {
    stars: r.star_count, forks: r.forks_count, license: key ? GITLAB_LICENSES[key] || key.toUpperCase() : null,
    last_commit: r.last_activity_at, archived: r.archived, description: r.description ?? null,
  };
}

async function codeberg({ path }) {
  const r = await getJson(`https://codeberg.org/api/v1/repos/${path}`);
  return {
    stars: r.stars_count, forks: r.forks_count, license: r.licenses?.[0] ?? null,
    last_commit: r.updated_at, archived: r.archived, description: r.description ?? null,
  };
}

const FETCHERS = { 'github.com': github, 'gitlab.com': gitlab, 'codeberg.org': codeberg };

const listings = loadListings();
const old = loadStats();
const next = {};
let changed = 0;
let failures = 0;

for (const item of listings) {
  const repo = parseRepo(item.repo);
  const prev = old[item.slug] || {};
  if (!repo) { next[item.slug] = prev; continue; }
  try {
    const data = await FETCHERS[repo.host](repo);
    next[item.slug] = { ...data, fetched_at: new Date().toISOString(), scan: prev.scan || { status: 'not-run' } };
    if (data.moved_to) console.log(`  ! ${item.slug}: repo moved to ${data.moved_to}; update the listing`);
    if (prev.stars !== data.stars || prev.last_commit !== data.last_commit) changed++;
    console.log(`✓ ${item.slug}: ★ ${data.stars}, last commit ${data.last_commit?.slice(0, 10)}${data.archived ? ', archived' : ''}`);
  } catch (err) {
    if (err instanceof NotFound) {
      next[item.slug] = { ...prev, missing: true, fetched_at: new Date().toISOString() };
      console.log(`✗ ${item.slug}: repository not found; the listing will be hidden`);
    } else {
      failures++;
      next[item.slug] = prev; // keep yesterday's numbers on a temporary error
      console.warn(`! ${item.slug}: ${err.message}`);
    }
  }
}

const sorted = Object.fromEntries(Object.keys(next).sort().map((k) => [k, next[k]]));
writeFileSync(STATS_FILE, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`\nRefreshed ${listings.length} listing(s): ${changed} changed, ${failures} temporary failure(s).`);
if (listings.length && failures === listings.length) process.exit(1);
