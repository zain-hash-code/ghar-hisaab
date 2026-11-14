# Vercel + Supabase

The desktop version continues to use SQLite and local receipt files. Cloud builds
use PostgreSQL and a private Supabase Storage bucket. Both use the same models.

## Initial deployment

1. Create a free Supabase project. Copy its transaction pooler connection string
   into `DATABASE_URL` (`pgbouncer=true&connection_limit=3&sslmode=require`) and
   its session pooler connection string into `DIRECT_URL`. URL-encode the database
   password. Use session mode for migrations; transaction pooling is for runtime.
2. Run `node scripts/cloud-password.mjs` once. Keep the generated password in a
   password manager. The ignored `artifacts/cloud-access.json` file contains the
   password and the hash to put in `APP_PASSWORD_HASH`.
3. Import the private GitHub repository in Vercel on the Hobby plan. Add all the
   server environment variables listed in `.env.example` for **Production**.
   Keep `SUPABASE_SERVICE_ROLE_KEY` server-only. Never prefix it with `NEXT_PUBLIC_`.
4. Deploy. `vercel.json` selects `npm run build:cloud`. The build generates the
   PostgreSQL client, applies versioned migrations, seeds default categories and
   stages, and creates the private storage bucket before building Next.js.
5. Open the deployed URL and enter the generated access password.

The cloud password is required even when the imported desktop database has no PIN.
Change it by generating a new hash, updating the Vercel environment variable, and
redeploying. Local PIN settings do not disable cloud protection. Supabase tables
have row-level security enabled with no public client policies; the server connects
through Prisma, and receipt access uses short-lived signed URLs after authentication.

Use separate Supabase projects and credentials for previews if you enable preview
deployments. Do not give pull-request previews production database credentials.

## Existing records

Take a backup ZIP from the desktop version, then upload it in the cloud app's
Settings > Backup and restore. Both desktop SQLite ZIPs and cloud JSON ZIPs can
be restored in cloud mode. Restore replaces cloud records and first saves a safety
backup in private cloud storage. Your original laptop data is unaffected.

Cloud backup ZIPs use `database.json` instead of `app.db`; they cannot currently be
restored into the desktop version. Receipts use direct browser-to-storage uploads
(25 MB each), so they do not pass through Vercel's request-body limit. Restore
uploads are limited to 50 MB by the free storage bucket configuration. Backups and
receipt downloads redirect to private signed URLs rather than returning large
files through a Vercel Function. Keep independent downloaded backups as well.

## Verification

```
npm test
npm run test:cloud
```

`test:cloud` creates an in-memory PostgreSQL-compatible PGlite server and a local
Supabase Storage API test double, builds cloud mode, and runs phone browser tests
for authentication, a 6 MB receipt upload, backups, restore, preserved file types,
ID sequences, and rejecting malformed backups. It uses ports 55432, 55433 and 3102.
It never uses the real `data` folder or a hosted Supabase account.

After running cloud tests, `npm run build` regenerates the SQLite client and builds
desktop mode. `npm run test:e2e` then runs the desktop and responsive layout suite.

Live Supabase storage and the Vercel deployment still need a smoke test after the
account connections and production environment variables have been configured.

## Current deployment

- Production URL: https://ghar-hisaab-seven.vercel.app
- Vercel project: `ghar-hisaab` in `zainarithmiks-8075` (Hobby).
- Supabase project: `kpxyhyswgkjitjvrqnxo` in Mumbai (`ap-south-1`).
- Functions run in Mumbai (`bom1`), alongside the database.
- Production credentials are stored as Vercel environment variables.
- The app password is in the ignored `artifacts/cloud-access.json` file.
- Deployment is performed through Vercel CLI. Automatic GitHub deployments need
  the owner to connect their GitHub account to Vercel first.

Live verification passed for password login/logout, a temporary fund entry, a
6 MB direct receipt upload and private download, cloud backup save/download, and
20 phone-sized pages with no page overflow. Temporary fund and receipt probes were
permanently removed after verification. All 25 application tables have RLS enabled
and the storage bucket is private.
