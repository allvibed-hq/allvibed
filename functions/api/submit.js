// POST /api/submit: turns the web form into a GitHub issue for review.
// Needs GITHUB_TOKEN (fine-grained, Issues: read and write on the site repo) and GITHUB_REPO (owner/name).
// The submitter's contact details stay private in KV (key contact:<issue number>), never in the issue.
// Optional: TURNSTILE_SECRET.
import { redirect, fail, sameOrigin, turnstileOk, overLimit, clean } from '../_shared.js';

const CATEGORIES = ['productivity-and-work', 'home-and-self-hosted', 'developer-tools', 'ai-agents-and-assistants',
  'automations-and-workflows', 'money-and-data', 'media-and-creativity', 'life-learning-and-fun'];
const BUILT = ['vibe-coded', 'ai-built-reviewed', 'ai-assisted'];
const REPO_RE = /^https:\/\/(github\.com|gitlab\.com|codeberg\.org)\/[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)+\/?$/;

const q = (s) => JSON.stringify(s); // a JSON string is valid YAML
const fence = (s) => s.replace(/~~~/g, '~ ~ ~');
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'project';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return new Response('Forbidden', { status: 403 });
  const form = await request.formData();
  if (clean(form.get('website'), 200)) return redirect(request, '/thanks/?s=submitted');

  const f = {
    name: clean(form.get('name'), 60),
    repo: clean(form.get('repo'), 300).replace(/\.git$/, ''),
    demo: clean(form.get('demo'), 300),
    tagline: clean(form.get('tagline'), 100),
    vibe: clean(form.get('vibe'), 320),
    category: clean(form.get('category'), 40),
    built: clean(form.get('built'), 30),
    built_with: clean(form.get('built_with'), 120),
    paid_services: clean(form.get('paid_services'), 200),
    author: clean(form.get('author'), 80),
    contact: clean(form.get('contact'), 200),
  };
  const missing = ['name', 'repo', 'tagline', 'vibe', 'category', 'built', 'author', 'contact'].filter((k) => !f[k]);
  if (missing.length) return fail(request, `Please fill in: ${missing.join(', ')}.`);
  if (!REPO_RE.test(f.repo)) return fail(request, 'The repository link must be a GitHub, GitLab or Codeberg project.');
  if (f.demo && !/^https:\/\/\S+$/.test(f.demo)) return fail(request, 'The demo link must start with https://.');
  if (!CATEGORIES.includes(f.category)) return fail(request, 'Please pick a category.');
  if (!BUILT.includes(f.built)) return fail(request, 'Please pick how it was built.');
  if (f.vibe.length < 20) return fail(request, 'Tell us a little more about the vibe: one or two sentences.');
  if (!form.get('owner') || !form.get('rules')) return fail(request, 'Please confirm both boxes at the end of the form.');
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) return fail(request, 'The form is not switched on yet. Please submit on GitHub instead.');
  if (!(await turnstileOk(env, form, request))) return fail(request, 'The spam check did not pass. Please try again.');
  if (await overLimit(env, request, 'submit', 5)) return fail(request, 'Too many submissions from here. Please wait an hour.');

  const today = new Date().toISOString().slice(0, 10);
  const draft = [
    `name: ${q(f.name)}`,
    `tagline: ${q(f.tagline)}`,
    `vibe: ${q(f.vibe)}`,
    `built: ${f.built}`,
    `repo: ${f.repo}`,
    f.demo ? `demo: ${f.demo}` : null,
    `author: { name: ${q(f.author)} }`,
    `category: ${f.category}`,
    'tags: { platform: [], built_with: [], needs: [] }',
    'setup: easy',
    f.paid_services ? `paid_services: ${q(f.paid_services)}` : null,
    'editors_pick: false',
    `added: ${today}`,
    'status: draft',
  ].filter(Boolean).join('\n');

  const body = `A submission from the allvibed.com form.

**Repository:** ${f.repo}
${f.demo ? `**Demo:** ${f.demo}\n` : ''}**Built with:** ${f.built_with || 'not given'}
**Submitter confirmed:** they made or maintain it, and it meets the six rules.

Draft listing for \`listings/${slugify(f.name)}.yml\` (the curator fills in tags and setup):

~~~yaml
${fence(draft)}
~~~

_The submitter's contact details are stored privately, not in this issue._`;

  const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'allvibed-submit',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: `Submission: ${f.name}`, body, labels: ['submission'] }),
  });
  if (!res.ok) {
    console.error('GitHub issue failed', res.status, await res.text().catch(() => ''));
    return fail(request, 'We could not save that just now. Please try again, or submit on GitHub.');
  }
  const issue = await res.json();
  if (env.KV) {
    await env.KV.put(`contact:${issue.number}`, JSON.stringify({ name: f.author, contact: f.contact, at: new Date().toISOString() }));
  }
  return redirect(request, '/thanks/?s=submitted');
}
