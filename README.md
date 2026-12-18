# allvibed

**Open-source tools built with AI that do one job well. Run them or fork them today.**

[allvibed.com](https://allvibed.com) is a hand-picked directory of useful vibe-coded software: projects that started with a feeling and were built by describing it to an AI. It exists to curb AI slop by showing what careful vibe coding looks like. Every listing meets [six public rules](https://allvibed.com/rules/).

## Submit a project

Use the [form on the site](https://allvibed.com/submit/) or [open a submission issue](../../issues/new?template=submit-listing.yml). New apps are listed once they pass the automatic checks; allvibed picks are reviewed by a person, and we ask the maker first.

## How the site works

- Every listing is one YAML file in [`listings/`](listings/). The file name is the listing's URL slug. An optional `icon:` names a square image in `listings/icons/` (the repo's own icon, or a crop of a screenshot); without one the card shows the first letter.
- Every newsletter issue is one YAML file in [`issues/`](issues/), such as `001.yml`. The newest published issue leads the front page, and each one gets a page at `/issues/<number>/`. Keep titles under 60 characters.
- [`data/stats.json`](data/stats.json) holds stars, forks, license, last commit and the secret-scan result. A GitHub Action refreshes it every day at 05:17 UTC and commits it, and Cloudflare rebuilds the site on that push.
- `scripts/build.mjs` turns the listings into a static site in `dist/`. There is no framework and one dependency (`yaml`).
- The site runs on Cloudflare Workers ([`wrangler.jsonc`](wrangler.jsonc)): static pages come from `dist/`, and [`src/worker.js`](src/worker.js) sends the two forms to `functions/`. `/api/subscribe` stores email signups in Workers KV, and `/api/submit` turns the web form into a GitHub issue while keeping the submitter's contact details private.

### Listing file

```yaml
name: Receipt Sorter
tagline: Turns photos of receipts into a monthly expense sheet.   # under 100 characters
vibe: I kept losing receipts at tax time. Snap a photo and it files the amount, shop and date into a spreadsheet.   # optional for New
built: vibe-coded            # vibe-coded | ai-built-reviewed | ai-assisted (optional for New)
repo: https://github.com/example/receipt-sorter   # GitHub, GitLab or Codeberg
demo: https://receipt-sorter.example.com           # optional
screenshots: [receipt-sorter-1.png]                # files in listings/screenshots/
author: { name: Example Dev, url: https://github.com/example }
category: money-and-data
tags: { platform: [web, self-hosted], built_with: [claude-code], needs: [paid-api-key] }   # platform drives "Runs on"
setup: easy                  # one-click | easy | some-setup | technical (optional for New)
paid_services: "Claude API, about $1 a month for 100 receipts"
editors_pick: false          # true = allvibed pick: needs consent, vibe, built and setup
replaces: [Expensify]        # optional: paid products it replaces, for "What it replaces" search
fun: weird                   # optional: fun | weird | delightful (never a pick)
room: old                    # optional, with fun: a Weird Wing room (os, ai, old, heroes, kids)
added: 2027-01-05
status: listed               # draft | listed | hidden
consent: https://github.com/example/receipt-sorter/issues/3   # the author's yes (link or date); required for picks
notes: Anything for curators. Never shown on the site.
```

Categories: `productivity-and-work`, `home-and-self-hosted`, `developer-tools`, `ai-agents-and-assistants`, `automations-and-workflows`, `money-and-data`, `media-and-creativity`, `life-learning-and-fun`.

Tags: see `TAGS` in [`scripts/lib.mjs`](scripts/lib.mjs).

### What hides a listing

- `status: draft` (shown only in preview builds) or `status: hidden`.
- The repository no longer exists.
- The daily Gitleaks scan finds possible secrets that no curator has checked. Only counts are stored. False alarms are recorded with `scan_reviewed` (see [docs/curating.md](docs/curating.md)).

A listing with no commit for 12 months, or an archived repo, shows an "Unmaintained" label.

## Run it locally

Needs Node 22.

```sh
npm install
npm run validate        # check every listing file
npm test                # unit tests
npm run build:preview   # build with drafts into dist/
npm run serve           # http://localhost:8080
```

`npm run refresh` updates `data/stats.json` (set `GITHUB_TOKEN` to avoid GitHub's 60-requests-an-hour limit). `npm run scan` runs the secret scan; it needs `git` and [Gitleaks](https://github.com/gitleaks/gitleaks) (`scripts/install-gitleaks.sh` installs a pinned, checksum-verified copy).

The forms need Cloudflare's runtime: `npx wrangler dev`.

## Hosting

Cloudflare Workers, configured in [`wrangler.jsonc`](wrangler.jsonc). The curator's routine is in [docs/curating.md](docs/curating.md).

## License

Code is MIT. Listing text is CC BY 4.0. Each listed project keeps its own license.
