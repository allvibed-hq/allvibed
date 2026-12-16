// Entry point on Cloudflare Workers. Static pages come from dist/ (see wrangler.jsonc);
// only /api/* reaches this code, and it hands each form to the same handlers Pages used.
import { onRequestPost as subscribe } from '../functions/api/subscribe.js';
import { onRequestPost as submit } from '../functions/api/submit.js';

const routes = { '/api/subscribe': subscribe, '/api/submit': submit };

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    const handler = routes[pathname.replace(/\/$/, '')];
    if (!handler) return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
    return handler({ request, env, waitUntil: ctx.waitUntil.bind(ctx) });
  },
};
