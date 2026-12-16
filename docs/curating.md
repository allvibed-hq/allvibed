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

## When the secret scan flags something

Gitleaks often flags things that aren't secrets: test fixtures, placeholder tokens in docs, translation keys. The scan log lists the rule names and counts, never the matches. To see them, run Gitleaks yourself:

```sh
git clone --depth 1 <repo url> /tmp/check && gitleaks dir /tmp/check --redact
```

- **A real secret:** don't list it. Tell the author privately (email or a private security advisory), never in a public issue.
- **False alarms:** add this to the listing, with the number of findings you checked:

  ```yaml
  scan_reviewed: { findings: 3, date: 2027-01-05, note: "False alarms: test fixtures and a placeholder token in the docs." }
  ```

  If a later scan finds more than that number, the listing hides again until someone checks the new ones.

New listings with unchecked findings fail the pull request check. Drafts only get a warning.

## Editor's picks

Set `editors_pick: true`. The home page shows the newest three picks; `/picks/` shows them all.

## Taking a listing down

Set `status: hidden` and say why in `notes`. Deleting the file also works.
