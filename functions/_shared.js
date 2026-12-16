// Helpers shared by the Pages Functions. Files starting with "_" are not routes.

export const redirect = (request, path) => Response.redirect(new URL(path, request.url).toString(), 303);
export const fail = (request, reason) => redirect(request, `/oops/?reason=${encodeURIComponent(reason)}`);

/** Accept only form posts from our own pages. */
export function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // some privacy browsers drop Origin on same-site posts
  return new URL(origin).host === new URL(request.url).host;
}

/** Verify a Cloudflare Turnstile token when TURNSTILE_SECRET is set. */
export async function turnstileOk(env, form, request) {
  if (!env.TURNSTILE_SECRET) return true;
  const token = form.get('cf-turnstile-response');
  if (!token) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) body.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const data = await res.json().catch(() => ({}));
  return data.success === true;
}

/** Simple per-IP limit stored in KV. Returns true when the caller is over the limit. */
export async function overLimit(env, request, bucket, max) {
  if (!env.KV) return false;
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const hour = new Date().toISOString().slice(0, 13);
  const key = `rl:${bucket}:${hour}:${await sha256(ip)}`;
  const count = Number((await env.KV.get(key)) || 0);
  if (count >= max) return true;
  await env.KV.put(key, String(count + 1), { expirationTtl: 3700 });
  return false;
}

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

export const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
export const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;
