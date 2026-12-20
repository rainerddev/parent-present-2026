# parent-present-2026

Tools for collecting information about 2027 events in Vienna and a website
for planning a family trip.

This is a purely personal project that is only public so I can use github pages for hosting.
If you as a random internet person come across this, feel free to look, but it's really ugly and super vibecoded.

## Python data mining

Place Python data-mining scripts in `scripts/`. To create and activate a local
virtual environment:

```sh
python3 -m venv scripts/.venv
source scripts/.venv/bin/activate
```

Install any dependencies needed by your scripts in that environment and run
them with `python scripts/<script>.py`. Virtual environments are not committed.

The initial event miner can be run with:

```sh
python scripts/mine_events.py
```

It fetches the configured Vienna 2027 oeticket listing and writes a new
timestamped snapshot under `data/`. To validate detail-page parsing against the checked-in fixture without making a
network request, run:

```sh
python scripts/mine_events.py --input sample.html
```

The listing-page fixture can be parsed the same way:

```sh
python scripts/mine_events.py --input sample-listing.html
```

## Website

Install Node.js and npm, then run:

```sh
npm ci
npm run build
npm start
```

Visit <http://localhost:3000>. TypeScript source is in `src/`; the build output
is written to `dist/`.