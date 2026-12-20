# Copilot instructions

## Commands

Install JavaScript dependencies:

```sh
npm ci
```

Compile the TypeScript server:

```sh
node node_modules/typescript/lib/tsc.js
```

Build the GitHub Pages artifact:

```sh
npm run build:site
```

This creates the ignored `site/` directory containing the frontend, the latest
event snapshot, all activity data, and slideshow pictures.

Run the local website:

```sh
npm start
```

The server listens on <http://localhost:3000>. A different port can be used
without changing source files:

```sh
PORT=3001 node dist/server.js
```

The repository currently has no test or lint scripts. At minimum, validate
frontend JavaScript with `node --check public/app.js` and check patches with
`git diff --check`.

`npm run build` normally invokes `tsc`, but the installed TypeScript 7 CLI
launcher is incompatible with the repository's Node 19 environment. Use the
direct compiler command above unless the Node toolchain is upgraded.

For the event miner:

```sh
python3 scripts/mine_events.py
```

This uses Eventim's public search API and writes a new UTC-timestamped
`data/events-*.json` snapshot. Fixture parsing is available with:

```sh
python3 scripts/mine_events.py --input sample.html
python3 scripts/mine_events.py --input sample-listing.html
```

Fixture mode does not make detail-page network requests unless
`--enrich-details` is explicitly supplied. The scraper uses only Python's
standard library; do not add a dependency without a clear need.

## Architecture

- `src/server.ts` is a small Node.js HTTP server. It serves the static files
  from `public/` and exposes repository `data/` and `pictures/` files for local
  development. It compiles to `dist/server.js`.
- `public/index.html`, `public/styles.css`, and `public/app.js` are the
  frontend. The frontend is intentionally framework-free and static-friendly.
- `public/app.js` currently fetches the specific checked-in event snapshot
  `data/events-2026-12-20T12-31-33Z.json`. When a newer snapshot becomes the
  source, update that URL or introduce a build-time latest-snapshot step.
- `data/events-*.json` contains event snapshots with `generatedAt`, `sourceUrl`,
  and event records containing `title`, `dates`, `link`, `description`,
  `category`, and `venue`.
- Additional activity data is loaded from:
  - `data/restaurants.json` for **Nationale Küche**
  - `data/museums.json` for **Museen**
  - `data/activities.json` for **Andere Aktivitäten**
- The four-step wizard is:
  1. Intro
  2. Hauptevent selection, with category, venue, date-range, and weekday
     filtering plus a calendar details view
  3. Extra-Aktivität selection, with collapsed multi-select sections
  4. Summary and sharing via WhatsApp or clipboard
- The main event is required before steps 3 and 4 can be reached. The selected
  calendar date, rather than the full event schedule, is used in the summary
  and shared message.
- The background slideshow uses JPEGs from `pictures/`. Images use
  `background-size: cover` so there is no empty space.

GitHub Pages can host the frontend as static files, but it cannot run the
Node.js HTTP server. Any Pages deployment must publish the frontend, data, and
picture assets through a build/deploy workflow. Do not introduce server-side
runtime assumptions into the browser code.

`.github/workflows/pages.yml` builds and deploys `site/` to GitHub Pages on
pushes to `main` or through manual workflow dispatch. The repository's Pages
source must be set to **GitHub Actions** in the repository settings.

## Conventions

- Keep TypeScript strict, target ES2022, use Node built-ins, and keep server
  source under `src/`.
- Keep build artifacts in `dist/`; never edit generated files there.
- Keep Python data-mining tooling under `scripts/`; do not mix it into the
  TypeScript build.
- All visible website UI text and accessibility labels are German. Keep
  conversation with the user in English.
- Preserve manual edits to copy in `public/index.html`; do not replace or
  “clean up” user-authored wording unless explicitly asked.
- Prefer plain CSS and framework-free browser JavaScript unless the project
  requirements change. Reuse existing palette variables, responsive rules,
  wizard components, and summary/detail patterns before adding new styles.
- Keep interactive controls keyboard-accessible and maintain appropriate
  `aria-label`, `aria-current`, `aria-live`, and focus styles.
