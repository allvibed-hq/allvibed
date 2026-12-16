// Scans each listed repository for leaked secrets with Gitleaks and records the result in data/stats.json.
// It clones the default branch (latest commit only) and never runs any code from the repo.
//
// Usage:
//   node scripts/scan.mjs                     scan every listing
//   node scripts/scan.mjs slug-a slug-b       scan only these
//   node scripts/scan.mjs --fail-on-leaks ... exit 1 if any repo has findings (used on pull requests)
//
// Needs git and gitleaks (https://github.com/gitleaks/gitleaks) on PATH.
// Only counts are written, never the findings themselves, so the site never points at someone's leaked key.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadListings, loadStats, parseRepo, unreviewedFindings, ROOT, STATS_FILE } from './lib.mjs';

const args = process.argv.slice(2);
const failOnLeaks = args.includes('--fail-on-leaks');
const only = new Set(args.filter((a) => !a.startsWith('--')));
const TMP = join(ROOT, '.scan-tmp');
const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LFS_SKIP_SMUDGE: '1' };

const stats = loadStats();
const listings = loadListings().filter((i) => !only.size || only.has(i.slug));
if (only.size && listings.length !== only.size) {
  console.error(`Unknown listing(s): ${[...only].filter((s) => !listings.some((i) => i.slug === s)).join(', ')}`);
  process.exit(1);
}

rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
let leaky = 0;
let drafts = 0;

for (const item of listings) {
  const repo = parseRepo(item.repo);
  if (!repo) continue;
  const dir = join(TMP, item.slug);
  const report = join(TMP, `${item.slug}.json`);
  const result = { scanned_at: new Date().toISOString() };
  try {
    execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'protocol.file.allow=never', 'clone', '--quiet', '--depth', '1',
      '--single-branch', '--no-tags', '--no-recurse-submodules', `https://${repo.host}/${repo.path}.git`, dir],
    { env, stdio: ['ignore', 'ignore', 'pipe'], timeout: 180_000 });
    execFileSync('gitleaks', ['dir', dir, '--no-banner', '--redact', '--max-target-megabytes', '5',
      '--report-format', 'json', '--report-path', report, '--exit-code', '0', '--log-level', 'error'],
    { stdio: ['ignore', 'ignore', 'pipe'], timeout: 300_000 });
    const findings = existsSync(report) ? JSON.parse(readFileSync(report, 'utf8')) : [];
    result.status = findings.length ? 'leaks' : 'passed';
    result.findings = findings.length;
    const rules = Object.entries(findings.reduce((m, f) => ({ ...m, [f.RuleID]: (m[f.RuleID] || 0) + 1 }), {}))
      .map(([rule, n]) => `${rule} ×${n}`).join(', ');
    const unchecked = unreviewedFindings(item, { scan: result });
    const reviewedNote = item.scan_reviewed ? `, ${item.scan_reviewed.findings} checked by a curator` : '';
    console.log(`${unchecked ? '✗' : '✓'} ${item.slug}: ${findings.length} possible secret(s)${rules ? ` (${rules})` : ''}${reviewedNote}`);
    if (unchecked) {
      if (item.status === 'draft') { drafts++; console.log('    draft: check these before asking the author to be listed'); } else leaky++;
    }
  } catch (err) {
    result.status = 'error';
    console.warn(`! ${item.slug}: scan failed (${String(err.stderr || err.message).trim().split('\n')[0]})`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(report, { force: true });
  }
  // A temporary failure should not wipe out a known result.
  const prev = stats[item.slug]?.scan;
  stats[item.slug] = { ...(stats[item.slug] || {}), scan: result.status === 'error' && prev?.status && prev.status !== 'not-run' ? { ...prev, last_error_at: result.scanned_at } : result };
}

rmSync(TMP, { recursive: true, force: true });
const sorted = Object.fromEntries(Object.keys(stats).sort().map((k) => [k, stats[k]]));
writeFileSync(STATS_FILE, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`\nScanned ${listings.length} repo(s); ${leaky} listing(s) and ${drafts} draft(s) with unchecked findings.`);
if (leaky || drafts) {
  console.log('Listings with unchecked findings are hidden. Run gitleaks on the repo yourself to see the details.');
  console.log('Real secret: tell the author privately. False alarm: add scan_reviewed to the listing (see docs/curating.md).');
}
if (failOnLeaks && leaky) process.exit(1);
