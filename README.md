# parent-present-2026

Tools for collecting information about 2027 events in Vienna and a website
for planning a family trip.

## Python data mining

Place Python data-mining scripts in `scripts/`. To create and activate a local
virtual environment:

```sh
python3 -m venv scripts/.venv
source scripts/.venv/bin/activate
```

Install any dependencies needed by your scripts in that environment and run
them with `python scripts/<script>.py`. Virtual environments are not committed.

## Website

Install Node.js and npm, then run:

```sh
npm ci
npm run build
npm start
```

Visit <http://localhost:3000>. TypeScript source is in `src/`; the build output
is written to `dist/`.