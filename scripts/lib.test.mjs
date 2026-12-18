import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRepo, validateListing, validateIssue, visibility } from './lib.mjs';

const good = {
  name: 'Receipt Sorter', tagline: 'Turns photos of receipts into a monthly expense sheet.',
  vibe: 'I kept losing receipts at tax time, so I built this.', built: 'vibe-coded',
  repo: 'https://github.com/example/receipt-sorter', author: { name: 'Example Dev', url: 'https://github.com/example' },
  category: 'money-and-data', tags: { platform: ['web'], built_with: ['claude-code'], needs: ['paid-api-key'] },
  setup: 'easy', editors_pick: false, added: '2027-01-05', status: 'draft',
};

test('parseRepo accepts GitHub, GitLab subgroups and Codeberg', () => {
  assert.deepEqual(parseRepo('https://github.com/a/b'), { host: 'github.com', path: 'a/b', owner: 'a', name: 'b' });
  assert.equal(parseRepo('https://gitlab.com/group/sub/proj').path, 'group/sub/proj');
  assert.equal(parseRepo('https://codeberg.org/a/b/').path, 'a/b');
  assert.equal(parseRepo('https://github.com/a/b/c'), null);
  assert.equal(parseRepo('http://github.com/a/b'), null);
  assert.equal(parseRepo('https://example.com/a/b'), null);
});

test('a complete draft passes', () => {
  assert.deepEqual(validateListing(good, 'receipt-sorter').errors, []);
});

test('a listed pick needs consent and a screenshot or demo', () => {
  const { errors } = validateListing({ ...good, status: 'listed', editors_pick: true }, 'receipt-sorter');
  assert.ok(errors.some((e) => e.startsWith('consent')));
  assert.ok(errors.some((e) => e.includes('screenshot or a demo')));
  const ok = validateListing({ ...good, status: 'listed', editors_pick: true, consent: '2027-01-02', demo: 'https://x.example' }, 'receipt-sorter');
  assert.deepEqual(ok.errors, []);
});

test('a New listing goes live without consent, vibe or setup', () => {
  const { vibe, setup, ...rest } = good;
  assert.deepEqual(validateListing({ ...rest, status: 'listed' }, 'receipt-sorter').errors, []);
  assert.ok(validateListing({ ...rest, status: 'listed', editors_pick: true, consent: '2027-01-02', demo: 'https://x.example' }, 'receipt-sorter').errors.length > 0);
});

test('fun listings are never picks, and rooms need a fun tag', () => {
  assert.deepEqual(validateListing({ ...good, fun: 'weird', room: 'os' }, 'receipt-sorter').errors, []);
  assert.ok(validateListing({ ...good, fun: 'weird', editors_pick: true }, 'receipt-sorter').errors.some((e) => e.includes('never an allvibed pick')));
  assert.ok(validateListing({ ...good, room: 'os' }, 'receipt-sorter').errors.some((e) => e.includes('fun tag')));
  assert.ok(validateListing({ ...good, fun: 'spooky' }, 'receipt-sorter').errors.some((e) => e.startsWith('fun must')));
});

test('bad values are caught', () => {
  const { errors } = validateListing({ ...good, tagline: 'x'.repeat(101), category: 'misc', tags: { platform: ['toaster'] }, extra: 1 }, 'Bad Name');
  assert.equal(errors.length, 5);
});

test('drafts, leaks and missing repos are hidden', () => {
  assert.equal(visibility(good, {}).show, false);
  assert.equal(visibility(good, {}, { includeDrafts: true }).show, true);
  const listed = { ...good, status: 'listed' };
  assert.equal(visibility(listed, {}).show, true);
  assert.equal(visibility(listed, { scan: { status: 'leaks' } }).show, false);
  assert.equal(visibility(listed, { missing: true }).show, false);
});

test('curator-checked scan findings do not hide a listing, new ones do', () => {
  const listed = { ...good, status: 'listed', scan_reviewed: { findings: 3, date: '2027-01-02', note: 'Test fixtures only.' } };
  assert.equal(visibility(listed, { scan: { status: 'leaks', findings: 3 } }).show, true);
  assert.equal(visibility(listed, { scan: { status: 'leaks', findings: 4 } }).show, false);
  assert.deepEqual(validateListing(listed, 'receipt-sorter').errors.filter((e) => e.startsWith('scan_reviewed')), []);
  const bad = validateListing({ ...good, scan_reviewed: { findings: -1 } }, 'receipt-sorter').errors;
  assert.equal(bad.filter((e) => e.startsWith('scan_reviewed')).length, 3);
});

test('validateIssue checks the title length, timeline states and linked listings', () => {
  const issue = { number: 1, title: 'Welcome to allvibed', date: '2026-12-16', summary: 'Hello.', intro: 'Hi.', status: 'published',
    timeline: [{ when: 'March', state: 'next', title: 'Launch' }], apps: ['usbtree'] };
  assert.deepEqual(validateIssue(issue, 'x.yml'), []);
  const bad = validateIssue({ ...issue, title: 'x'.repeat(61), timeline: [{ when: 'May', state: 'soon', title: 'Y' }], apps: ['no-such-tool'] }, 'x.yml');
  assert.ok(bad.some((e) => e.includes('under 60')));
  assert.ok(bad.some((e) => e.includes('done, now or next')));
  assert.ok(bad.some((e) => e.includes('no-such-tool')));
});
