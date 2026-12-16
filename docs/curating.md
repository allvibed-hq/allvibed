# Curating listings

## From candidate to listing

1. Check the project against [the six rules](https://allvibed.com/rules/).
2. Add `listings/<slug>.yml` with `status: draft`. Draft the vibe line from the README if the author hasn't written one, and say so in `notes`.
3. Send the outreach message from the plan doc and wait for the author's yes.
4. Put the author's words into `vibe` and `built`, add a screenshot to `listings/screenshots/`, set `consent:` to a link to their yes (or the date), and set `status: listed`.
5. Open a pull request. The "Check listings" Action validates the file, builds the site and runs a secret scan on the repo. Merge when it's green, and Cloudflare publishes it within a couple of minutes.

## From a submission

A form submission arrives as a GitHub issue labelled `submission`, with a draft listing file in it. The submitter's contact details are in Cloudflare KV under `contact:<issue number>`:

```sh
npx wrangler kv key get "contact:<number>" --namespace-id <allvibed id> --remote
```

Copy the draft into `listings/`, fill in tags and setup, and follow steps 4 and 5. A submission through the form or the issue template counts as the author's consent: set `consent:` to the issue link.

## Editor's picks

Set `editors_pick: true`. The home page shows the newest three picks; `/picks/` shows them all.

## Taking a listing down

Set `status: hidden` and say why in `notes`. Deleting the file also works.
