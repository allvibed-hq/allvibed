// Share images (Open Graph): 1200×630 PNGs in the "Paper" style Jeff picked on Dec 16, 2026.
// Layouts are built as satori element trees (flexbox, like the site's CSS), then drawn to PNG by resvg.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const font = (pkg, file) => readFileSync(require.resolve(`@fontsource/${pkg}/files/${file}`));
const FONTS = [
  { name: 'Inter', weight: 400, style: 'normal', data: font('inter', 'inter-latin-400-normal.woff') },
  { name: 'Inter', weight: 600, style: 'normal', data: font('inter', 'inter-latin-600-normal.woff') },
  { name: 'Inter', weight: 800, style: 'normal', data: font('inter', 'inter-latin-800-normal.woff') },
  { name: 'Newsreader', weight: 400, style: 'italic', data: font('newsreader', 'newsreader-latin-400-italic.woff') },
  { name: 'Newsreader', weight: 500, style: 'normal', data: font('newsreader', 'newsreader-latin-500-normal.woff') },
];

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
// Nord (Jeff, 18 Dec 2026): snow ground, polar ink, frost-blue accent, aurora-orange vibe label.
const C = { bg: '#eceff4', ink: '#2e3440', body: '#4c566a', line: '#d8dee9', accent: '#476a96', logo: '#5e81ac', vibe: '#9e4e36', vibeSoft: '#f4e2da', pick: '#ffffff', pickSoft: '#476a96' };

// Minimal element helper: h('div', style, ...children). Strings are text.
const h = (type, style = {}, ...children) => ({ type, props: { style, children: children.flat().filter((c) => c != null && c !== false) } });
const svg = (w, hgt, viewBox, inner) => ({ type: 'svg', props: { width: w, height: hgt, viewBox, children: inner } });
const path = (d, attrs) => ({ type: 'path', props: { d, ...attrs } });
const rect = (attrs) => ({ type: 'rect', props: attrs });

// Shortens text at a word boundary.
export function clip(text, max) {
  const t = String(text || '').trim().replace(/\s+/g, ' ');
  if (t.length <= max) return t;
  // Prefer ending on a whole sentence if one fits in most of the space.
  const sentences = t.match(/[^.!?]+[.!?]+/g) || [];
  let out = '';
  for (const s of sentences) {
    if ((out + s).trim().length > max) break;
    out += s;
  }
  if (out.trim().length >= max * 0.55) return out.trim();
  return `${t.slice(0, t.lastIndexOf(' ', max - 1)).replace(/[,.;:]$/, '')}…`;
}

const logo = () => h('div', { display: 'flex', alignItems: 'center', gap: 12, fontWeight: 800, fontSize: 28, letterSpacing: -0.5, color: C.ink },
  svg(40, 40, '0 0 64 64', [
    rect({ width: 64, height: 64, rx: 14, fill: C.logo }),
    path('M14 24c6-6 12 6 18 0s12 6 18 0M14 34c6-6 12 6 18 0s12 6 18 0M14 44c6-6 12 6 18 0s12 6 18 0', { fill: 'none', stroke: '#fff', 'stroke-width': 4.5, 'stroke-linecap': 'round' }),
  ]),
  'allvibed');

const star = () => svg(26, 26, '0 0 16 16', [path('M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.75.75 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z', { fill: C.ink })]);

const frame = (...children) => h('div', {
  boxSizing: 'border-box', width: OG_WIDTH, height: OG_HEIGHT, padding: '60px 72px', background: C.bg, color: C.ink, fontFamily: 'Inter',
  display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
}, ...children);

const footer = (left, right) => h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 32, borderTop: `2px solid ${C.line}`, paddingTop: 26 }, left, right);

// A listing: the vibe first, then the name, tagline, stars and license.
function listing({ name, tagline, vibe, stars, license, pick }) {
  // A New listing may not have its vibe line yet: then the tagline takes the big slot.
  const quote = clip(vibe || tagline, 170);
  const quoteSize = quote.length > 130 ? 36 : quote.length > 90 ? 42 : 48;
  const starsText = stars != null && stars >= 10 ? String(stars >= 1000 ? `${(stars / 1000).toFixed(stars >= 10000 ? 0 : 1)}k` : stars) : null;
  return frame(
    h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
      logo(),
      pick ? h('div', { fontSize: 20, fontWeight: 600, color: C.pick, background: C.pickSoft, borderRadius: 999, padding: '8px 18px' }, 'allvibed pick') : null),
    h('div', { display: 'flex', flexDirection: 'column', gap: 18 },
      h('div', { display: 'flex', alignSelf: 'flex-start', fontSize: 17, fontWeight: 800, color: C.vibe, background: C.vibeSoft, borderRadius: 8, padding: '5px 12px' }, vibe ? 'The vibe' : 'What it does'),
      h('div', { fontFamily: 'Newsreader', fontStyle: 'italic', fontSize: quoteSize, lineHeight: 1.28, maxWidth: 1020 }, quote)),
    footer(
      h('div', { display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 760 },
        h('div', { fontSize: name.length > 22 ? 44 : 56, lineHeight: 1.05, fontWeight: 800, letterSpacing: -1.5 }, clip(name, 40)),
        vibe ? h('div', { fontSize: 24, lineHeight: 1.3, color: C.body }, clip(tagline, 75)) : null),
      h('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, fontSize: 22, color: C.body, flexShrink: 0 },
        starsText ? h('div', { display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 30, color: C.ink }, star(), starsText)
          : h('div', { fontWeight: 800, fontSize: 26, color: C.ink }, 'New'),
        license ? `Open source · ${license}` : 'Open source')),
  );
}

// A newsletter issue: big serif title and its summary.
function issue({ number, title, summary, when }) {
  return frame(
    h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
      logo(),
      h('div', { fontSize: 22, fontWeight: 600, color: C.accent }, `Newsletter · Issue ${number} · ${when}`)),
    h('div', { display: 'flex', flexDirection: 'column', gap: 20 },
      h('div', { fontFamily: 'Newsreader', fontWeight: 500, fontSize: title.length > 40 ? 68 : 84, lineHeight: 1.04 }, clip(title, 70)),
      h('div', { fontSize: 28, lineHeight: 1.35, color: C.body, maxWidth: 980 }, clip(summary, 140))),
    footer(h('div', { fontSize: 22, color: C.body }, 'Open-source tools built with AI that do one job well'), h('div', { fontSize: 22, fontWeight: 800 }, 'Every Friday')),
  );
}

// Any other page: a heading and one line under it.
function plain({ heading, sub }) {
  return frame(
    logo(),
    h('div', { display: 'flex', flexDirection: 'column', gap: 20 },
      h('div', { fontSize: heading.length > 45 ? 64 : 72, lineHeight: 1.05, fontWeight: 800, letterSpacing: -2.4, maxWidth: 1000 }, clip(heading, 90)),
      sub ? h('div', { fontFamily: 'Newsreader', fontStyle: 'italic', fontSize: 30, color: C.body, maxWidth: 1000 }, clip(sub, 140)) : null),
    footer(h('div', { fontSize: 22, color: C.body }, 'Run them or fork them today'), h('div', { fontSize: 22, fontWeight: 800 }, 'allvibed.com')),
  );
}

const LAYOUTS = { listing, issue, plain };

export async function renderOg(spec) {
  const svgText = await satori(LAYOUTS[spec.kind](spec), { width: OG_WIDTH, height: OG_HEIGHT, fonts: FONTS });
  return new Resvg(svgText, { fitTo: { mode: 'width', value: OG_WIDTH }, font: { loadSystemFonts: false } }).render().asPng();
}
