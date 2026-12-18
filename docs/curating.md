# Curating listings

## Two shelves: New and allvibed picks

- **New** (`editors_pick: false`): listed as soon as it passes the automatic checks (open source, built with AI, a commit in the last 12 months, secret scan). No maker consent needed. `vibe`, `built` and `setup` are optional; write the tagline and any draft vibe line from the README and say so in `notes`. The site marks these "New, not reviewed" and invites the maker to correct or remove them.
- **allvibed pick** (`editors_pick: true`): a person checked it against all six rules and the maker said yes. Needs `vibe`, `built`, `setup`, `consent:` and a screenshot or demo. Fun listings are never picks.

## From candidate to New listing

1. Add `listings/<slug>.yml` with `status: listed` and `editors_pick: false`.
2. Set `tags.platform` (it drives the Apps page's "Runs on" buttons) and, when it's an open alternative to a paid product, `replaces: [Product]` (it drives the "What it replaces" search).
3. Add a screenshot to `listings/screenshots/` when the README has one.
4. Open a pull request. The "Check listings" Action validates the file, builds the site and runs a secret scan on the repo. Merge when it's green, and Cloudflare publishes it within a couple of minutes.

## From New to pick

1. Send the outreach message from the plan doc and wait for the author's yes.
2. Put the author's words into `vibe` and `built`, set `setup`, set `consent:` to a link to their yes (or the date), and set `editors_pick: true`.

## The Weird Wing

Fun, weird and delightful things get `fun: fun | weird | delightful` and, to hang in the wing at `/weird-wing/`, a `room:` (`os`, `ai`, `old`, `heroes` or `kids`; rooms are in `ROOMS` in `scripts/lib.mjs`). `medium:` is the one-line placard ("Hobby OS, Claude Code"), and `warning:` shows a caution on the placard. An `icon:` SVG in `listings/icons/` is used as the exhibit's art when there's no screenshot. Wing exhibits still need a licence and must run.

## From a submission

A form submission arrives as a GitHub issue labelled `submission`, with a draft listing file in it. The submitter's contact details are in Cloudflare KV under `contact:<issue number>`:

```sh
npx wrangler kv key get "contact:<number>" --namespace-id <allvibed id> --remote
```

Copy the draft into `listings/`, fill in tags and setup, and open a pull request. A submission through the form or the issue template counts as the author's consent: set `consent:` to the issue link, so it can become a pick once reviewed.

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

Set `editors_pick: true` (see "From New to pick"). The Apps page's "Editor's picks only" toggle and "Picks first" sort show them.

## Taking a listing down

Set `status: hidden` and say why in `notes`. Deleting the file also works.
