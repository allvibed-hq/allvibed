// POST /api/subscribe: stores a newsletter signup in Workers KV.
// Needs a KV namespace bound as KV. Optional: TURNSTILE_SECRET.
import { redirect, fail, sameOrigin, turnstileOk, overLimit, clean, EMAIL_RE } from '../_shared.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return new Response('Forbidden', { status: 403 });
  const form = await request.formData();

  // Bots fill the hidden field; pretend it worked.
  if (clean(form.get('website'), 200)) return redirect(request, '/thanks/?s=subscribed');

  const email = clean(form.get('email'), 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return fail(request, 'That email address does not look right.');
  if (!env.KV) return fail(request, 'Signups are not switched on yet. Please try again soon.');
  if (!(await turnstileOk(env, form, request))) return fail(request, 'The spam check did not pass. Please try again.');
  if (await overLimit(env, request, 'subscribe', 10)) return fail(request, 'Too many tries. Please wait an hour.');

  const key = `sub:${email}`;
  if (!(await env.KV.get(key))) {
    await env.KV.put(key, JSON.stringify({
      email,
      source: clean(form.get('source'), 20) || 'site',
      subscribed_at: new Date().toISOString(),
    }));
  }
  return redirect(request, '/thanks/?s=subscribed');
}
