# Fold

A single-user task workspace built with React, TypeScript, Vite, Tailwind, Lucide, Motion, TanStack Query, dnd-kit and Supabase. No application server is needed.

## Run locally

Use Node 24 LTS and npm. From the repository root run `npm ci` and `npm run dev`. Open the localhost URL printed by Vite.

With both Supabase values absent, development mode opens a labeled example workspace. Changes stay in that browser's local storage. Settings can clear the example tasks and projects. This preview is for fictional data only. Production builds require both variables. Sample data is never imported to Supabase.

Press **Q** to add a task and **Ctrl/Cmd K** to find commands. Click a task or right-click its row for details and actions. The checklist count expands subtasks. Drag board cards by their handles or use the status selector. Drop over a card to insert before it or use the bottom of a column to append. Use Projects to edit and reorder projects. Archive keeps a project out of the sidebar while its tasks stay available. Deleting a project moves its tasks to Inbox.

## Connect Supabase

1. Choose an authorized Supabase project. Use a fresh database or review existing public objects for conflicts first. Run [001_fold.sql](supabase/migrations/001_fold.sql) once in the SQL Editor. The migration runs in a transaction. Keep RLS enabled. See [the schema notes](supabase/SCHEMA.md).
2. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` to the project HTTPS URL and `VITE_SUPABASE_PUBLISHABLE_KEY` to its publishable client key from the Connect dialog. Restart Vite. Everything prefixed with VITE_ is public. Keep privileged keys, database passwords and OAuth secrets out of the frontend.
3. Under Authentication, enable the Email provider and email confirmation. Set a minimum password length of at least eight. In URL Configuration set Site URL to your canonical app origin. Add exact [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) for each authorized origin including the root and recovery query. For local development allow `http://localhost:5173/` and `http://localhost:5173/?reset=1`. Adjust the port if necessary. Keep the Supabase confirmation and recovery links in the email templates. The SDK consumes the returned session at the root.
4. Supabase's built-in sender has restrictive recipient and rate limits. Use authorized team addresses for initial checks. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) with a verified sender before public signups. Verify confirmation and recovery emails independently. Fold does not provision email services.
5. Optional Google sign-in requires [Google OAuth setup](https://supabase.com/docs/guides/auth/social-login/auth-google). Configure consent and a web client, add your app origins and the callback URI shown by Supabase, then enter the client ID and secret in Supabase's Google provider settings. Set only `VITE_GOOGLE_AUTH=true` in Vite and rebuild.

## Verify

- `npm run lint` and `npm run typecheck` check the frontend.
- `npm test` runs recurrence tests and executes the real migration in PGlite with simulated Supabase roles and two distinct user IDs. It needs no project credentials.
- `npm run test:browser` expects an unconfigured preview running at localhost port 5173 and Microsoft Edge installed. Set BROWSER_CHANNEL to chrome to use Chrome. It opens isolated browser contexts and saves ignored desktop and mobile screenshots. Authentication checks intercept SDK requests with mock responses.
- `npm run build` type-checks and builds dist. Use `npm run preview` to inspect a configured production build. Allow the preview origin for auth when testing email links.

### Hosted release checklist

Use two separate confirmed test accounts in isolated browser profiles. Keep RLS on. Register, follow the verification email, sign out, try an incorrect password and sign back in. Reload to check persistence. Request a password reset, follow the link, change the password and check both old and new credentials. Verify expired links, session expiration and any enabled OAuth provider.

Create a project, task, label, checklist and recurrence as A. Check that B sees none after reload. Using B's signed-in SDK session in a test harness, query A's IDs, attempt to update A's task and try to reference A's project and label on B's own task. Expect zero visible/updated rows and rejected foreign keys. Verify A's original rows again. Run the reverse check and test signed-out requests. Never test isolation with a privileged SQL Editor session alone.

Check a completed recurrence after reload, project deletion, bulk actions, mobile navigation and date boundaries in the target timezone. Disconnect the network during an edit and confirm rollback. If a free project pauses, restore it in Supabase and retry. No synthetic keep-alive runs.

## Publish after approval

1. Review `git status` for secrets, commit the source, lockfile, docs and migration, then push to a GitHub repository you control after approval.
2. In Vercel choose Add New → Project, connect GitHub and import the repository. Select the root directory, [Vite preset](https://vercel.com/docs/frameworks/frontend/vite), Node 24, install command `npm ci`, build command `npm run build` and output `dist`. Navigation is state-based at /, so no deep-link rewrites are needed.
3. Set both required VITE variables in the intended environment and optionally enable Google. Use a separate backend for untrusted previews or leave them unconfigured. Approve deployment before selecting Deploy. Changing build variables requires a fresh build.
4. Set the production Site URL and allow the exact production root and recovery URLs in Supabase, for example `https://your-domain.example/` and `https://your-domain.example/?reset=1`. Repeat the hosted checks on HTTPS.

## Design and limits

The dashboard derives counts from visible, unarchived tasks. Pending means To Do. Active includes In Progress. Completed counts all unarchived completions. The chart covers the last seven device-local days. Recent activity reflects the latest task edits. Dates are calendar dates, while completion timestamps are UTC instants. Reminders are checked in the open app once per tab per day when tasks are due. Browser notifications require permission and support. There is no closed-app delivery.

TanStack Query caches one workspace per user. Projects and tasks load in 200-row pages, with 50 tasks rendered per list batch. Search is debounced locally. This keeps views consistent but initial load and memory use still scale with total history. For large accounts move filtering and aggregates to indexed server queries before increasing capacity. Writes use one transaction with optimistic rollback. Concurrent edits to the same task use last-write-wins. There is no realtime, offline sync, file storage or background worker.

Recheck [Supabase pricing](https://supabase.com/pricing) before deployment. At review the free plan listed 500 MB of database space per project, 1 GB storage, 5 GB egress, 50,000 monthly active users, two active free projects and pausing after a week of inactivity. Monitor usage in the dashboard. No paid upgrade is automated.
