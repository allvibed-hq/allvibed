// Checks every listing file. Exits 1 if any listing has an error.
// Usage: node scripts/validate.mjs [listings/foo.yml ...]
import { relative, resolve } from 'node:path';
import { loadListings, validateListing, parseRepo, ROOT } from './lib.mjs';

const only = new Set(process.argv.slice(2).map((p) => resolve(p)));
let listings;
try {
  listings = loadListings();
} catch (err) {
  console.error(`Could not read a listing file:\n${err.message}`);
  process.exit(1);
}

let failed = 0;
const seenRepos = new Map();
for (const item of listings) {
  const repo = parseRepo(item.repo);
  const key = repo ? `${repo.host}/${repo.path}`.toLowerCase() : null;
  if (key && seenRepos.has(key)) {
    console.error(`✗ ${item.slug}: same repo as ${seenRepos.get(key)}`);
    failed++;
  }
  if (key) seenRepos.set(key, item.slug);

  if (only.size && !only.has(item.file)) continue;
  const { errors, warnings } = validateListing(item, item.slug);
  const where = relative(ROOT, item.file);
  if (errors.length) {
    failed++;
    console.error(`✗ ${where}`);
    for (const e of errors) console.error(`    - ${e}`);
  } else {
    console.log(`✓ ${where}${item.status === 'draft' ? ' (draft)' : ''}`);
  }
  for (const w of warnings) console.warn(`    ! ${w}`);
}

console.log(`\n${listings.length} listing files, ${failed} with errors.`);
process.exit(failed ? 1 : 0);
