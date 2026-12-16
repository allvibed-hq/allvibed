# Putting allvibed.com live on Cloudflare Pages

Everything here fits in Cloudflare's free plan: Pages, Pages Functions, one Workers KV namespace and Turnstile. Expect about 20 minutes.

## 1. Make the repo public (when you're ready to launch)

The submission issue form, "Edit this listing" links and the daily Action's free minutes all work best on a public repo. In GitHub: **allvibed-hq/allvibed → Settings → General → Danger Zone → Change visibility → Public**. Cloudflare Pages works with a private repo too, so you can connect it first and flip this later.

## 2. Create the Pages project

1. In the Cloudflare dashboard go to **Workers & Pages → Create → Pages → Connect to Git**.
2. Authorize Cloudflare's GitHub app for the **allvibed-hq** organization and pick the **allvibed** repo.
3. Build settings:
   - Framework preset: **None**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: leave empty
4. **Environment variables → Production**: nothing needed yet.
5. **Environment variables → Preview**: add `INCLUDE_DRAFTS` = `1`, so branch previews show draft listings (they also get `noindex`).
6. Save and deploy. The site appears at `<project>.pages.dev`.

The build image reads `.nvmrc` and uses Node 22. If it ever picks an older Node, add `NODE_VERSION` = `22` to both environments.

## 3. Storage for signups and submitter contacts

1. **Workers & Pages → KV → Create a namespace** called `allvibed`. Create a second one, `allvibed-preview`, for previews.
2. In the Pages project: **Settings → Bindings → Add → KV namespace**. Variable name `KV`. Production → `allvibed`, Preview → `allvibed-preview`.

## 4. The submission form

1. In GitHub, create a **fine-grained personal access token**: Settings → Developer settings → Fine-grained tokens → Generate. Resource owner **allvibed-hq**, only the **allvibed** repo, permission **Issues: Read and write**. Set an expiry and a reminder to renew it.
2. In the Pages project: **Settings → Variables and secrets** (Production):
   - `GITHUB_TOKEN` (type **Secret**) = the token
   - `GITHUB_REPO` (type Text) = `allvibed-hq/allvibed`
3. In GitHub, create the labels `submission` and `listing-report` if they aren't there.

Until these are set, the form shows a friendly "not switched on yet" message with a link to the GitHub issue form.

## 5. Spam protection (recommended before launch)

1. **Turnstile → Add widget**, hostname `allvibed.com`, mode **Managed**.
2. Pages project, Production variables:
   - `TURNSTILE_SITE_KEY` (Text) = the site key. The build puts the widget on the forms.
   - `TURNSTILE_SECRET` (Secret) = the secret key. The functions check it.
3. Redeploy.

The forms also have a hidden honeypot field and a per-IP limit (10 signups, 5 submissions an hour).

## 6. Custom domain

1. Pages project → **Custom domains → Set up a domain** → `allvibed.com`. If the domain's DNS isn't on Cloudflare yet, Cloudflare walks you through moving the nameservers from your registrar (free).
2. Add `www.allvibed.com` too, then add a **Redirect Rule** (Rules → Redirect Rules) from `www.allvibed.com/*` to `https://allvibed.com/${1}`, status 301.

## 7. The contact address

The site lists `hello@allvibed.com`. **Email → Email Routing** (free) can forward it to your own inbox. To use a different address, change `contact` in `scripts/lib.mjs`.

## 8. Exporting newsletter signups

When you pick a newsletter tool:

```sh
npx wrangler kv key list --namespace-id <allvibed id> --prefix sub: --remote
```

Each value holds the email, the date and which form it came from. A small export script can be added once the tool is chosen.

## Costs

All free at this size. Limits worth knowing on the free plan: 500 builds a month on Pages (the daily refresh uses about 30), 100,000 function requests a day, and 1,000 KV writes a day.
