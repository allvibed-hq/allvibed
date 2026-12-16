// Checks the built site in dist/ for search basics. Run after "npm run build".
// Every page needs a unique title, a description, a canonical URL and a share image; JSON-LD must parse;
// the sitemap must list only pages that exist and are not marked noindex.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT, SITE } from './lib.mjs';

const DIST = join(ROOT, 'dist');
const preview = readFileSync(join(DIST, 'robots.txt'), 'utf8').indexOf('Sitemap:') === -1;
const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);

const walk = (dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : []));
const urlPath = (file) => `/${relative(DIST, file).replace(/index\.html$/, '')}`;
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const titles = new Map();
const noindex = new Set();
for (const file of walk(DIST)) {
  const path = urlPath(file);
  const doc = readFileSync(file, 'utf8');
  const title = doc.match(/<title>([^<]*)<\/title>/)?.[1];
  const description = doc.match(/<meta name="description" content="([^"]*)">/)?.[1];
  const canonicals = [...doc.matchAll(/<link rel="canonical" href="([^"]*)">/g)].map((m) => m[1]);
  const isNoindex = doc.includes('<meta name="robots" content="noindex">');
  if (isNoindex) noindex.add(path);

  if (!title) fail(path, 'no <title>');
  else if (!isNoindex) {
    if (titles.has(title)) fail(path, `same title as ${titles.get(title)}: "${title}"`);
    titles.set(title, path);
  }
  if (!description) fail(path, 'no meta description');
  else if (unescape(description).length > 320) fail(path, `meta description is ${description.length} characters (max 320)`);
  if (canonicals.length !== 1) fail(path, `expected 1 canonical link, found ${canonicals.length}`);
  else if (canonicals[0] !== `${SITE.url}${path}`) fail(path, `canonical is ${canonicals[0]}`);
  if ((doc.match(/<h1[\s>]/g) || []).length !== 1 && !doc.includes('data-thanks')) fail(path, 'should have exactly one <h1>');
  if (preview && !isNoindex) fail(path, 'preview pages must be noindex');
  const ogImage = doc.match(/<meta property="og:image" content="([^"]*)">/)?.[1];
  if (!ogImage) fail(path, 'no og:image');
  else if (!ogImage.startsWith(`${SITE.url}/og/`) || !existsSync(join(DIST, ogImage.slice(SITE.url.length)))) fail(path, `og:image ${ogImage} has no file`);

  for (const m of doc.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { fail(path, `JSON-LD does not parse: ${e.message}`); }
  }
}

if (!preview) {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  for (const [, loc] of sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)) {
    const path = loc.slice(SITE.url.length);
    if (!loc.startsWith(SITE.url)) fail('sitemap.xml', `${loc} is not on ${SITE.url}`);
    else if (!existsSync(join(DIST, path, 'index.html'))) fail('sitemap.xml', `${loc} has no page`);
    else if (noindex.has(path)) fail('sitemap.xml', `${loc} is marked noindex`);
  }
}

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`SEO check passed: ${titles.size} indexable page(s)${preview ? ' (preview build, all noindex)' : ''}.`);
