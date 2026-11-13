# Ghar Hisaab

A private, local-only tracker for the money spent building a house. It records the cash you hand to your brother, every expense he makes from it, udhaar with suppliers, contractor agreements, labour, material stock and budgets by construction stage. Everything stays on this laptop.

The full requirements are in [PRD.md](PRD.md).

## Run it

Double-click `start.bat`. The first run installs and builds the app, which takes a few minutes. After that it starts in seconds and opens http://127.0.0.1:3000 in your browser. Keep the black window open while you use the app and close it to stop.

To put an icon on the desktop, run this once:

```
powershell -ExecutionPolicy Bypass -File scripts\create-shortcut.ps1
```

The app only listens on this laptop. Other devices on your Wi-Fi cannot open it.

## Your data

- Everything is in the `data` folder: `app.db` holds the records and `receipts` holds the photos.
- Back up from **Settings, Backup and restore**. One zip contains the database and every receipt. Point the backup folder at a USB drive in **Settings, Preferences**, or switch on automatic backup at every start.
- Restoring replaces all current data, but the app saves a safety backup of the current data first.
- Deleted items go to **Settings, Trash** and can be restored until you delete them permanently.

## After changing the code

```
npm run build
```

Then start the app again. `npm run dev` runs a development server with live reload on the same address.

## Tests

```
npm test            # unit tests for money, balances, projections, stock and dates
npm run test:e2e    # end-to-end tests in Chrome against a throwaway database in data-test
npm run typecheck
```

The end-to-end suite needs a fresh `npm run build` first. It never touches the real `data` folder.

The suite also checks 30 populated pages at eight widths (320–1440 px), verifies phone-sized form controls, and exercises touch navigation, collective expense entry, labour entry and the PIN lock. Phone screenshots are attached to the Playwright report.

To check speed with a large dataset:

```
set DATA_DIR=data-perf && node scripts/db.mjs deploy && node scripts/perf-seed.mjs
set DATA_DIR=data-perf && npx next start -p 3200 -H 127.0.0.1
```

## Project layout

```
app/            pages and file routes (receipts, exports, backup download)
components/     shared UI, forms and charts
lib/            database, calculations, queries, server actions, backup
prisma/         database schema and migrations
scripts/        database migration, test server, performance seed, desktop shortcut
tests/          unit and end-to-end tests
data/           your database and receipts (not part of the code)
```

Built with Next.js 16, React 19, Prisma 6 on SQLite, Tailwind CSS 4 and Recharts.

For the Vercel + Supabase version, see [Cloud deployment](CLOUD_DEPLOYMENT.md).
