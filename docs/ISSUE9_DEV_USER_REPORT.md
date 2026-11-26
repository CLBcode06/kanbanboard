# CM6311 Issue #9 — Temporary Development User for Projects Page Testing

**Status:** local-development capability only. This is not production authentication, and it is
not a substitute for the session system that is being implemented by the authentication
teammate.

---

## 1. Why temporary development access was necessary

Issue #9 (FR1, DR9 — *Create and Manage Multiple Projects*) is implemented and its tests pass,
but it cannot be exercised in the browser: [src/auth.ts](../src/auth.ts) returned `null`
unconditionally, because the real session/login system has not been implemented yet. The
Projects page is correctly gated behind authentication and therefore always showed its
"Sign in required" state, with no way to reach the list, create a project or open a board.

This adapter closes that gap for local development only: it provides **one dedicated
development user** from the real SQLite database, through a clearly isolated, opt-in,
loopback-only mechanism. It never touches the login/sign-up flows and it does not change how
production behaves (no authenticated session ⇒ rejected, as before).

## 2. Files created or modified

| File | Change |
| --- | --- |
| `server/routes/devAuth.ts` | **New.** Development-only adapter. `GET /api/dev-auth/user` returns the dedicated development user's database ID. |
| `server/routes/index.ts` | **Modified.** Mounts `/dev-auth` only when the adapter is explicitly enabled and the server is not running in production. |
| `server/db/index.ts` | **Modified.** When development-user mode is enabled, the server uses the isolated database `data/app.dev.db` instead of `data/app.db`. `DATABASE_PATH` always overrides. |
| `src/auth.ts` | **Modified.** `getCurrentUserId()` is now asynchronous (matching the future session lookup) and contains a clearly marked, compile-time-gated development block. |
| `src/views/ProjectsView.vue` | **Modified.** Resolves the user asynchronously on mount and shows a loading state until authentication has been resolved. |
| `src/tests/ProjectsView.test.ts` | **Modified.** Updated the mocked `getCurrentUserId` to the asynchronous signature and added a loading-state test. |
| `src/tests/auth.test.ts` | **New.** Tests the client-side development adapter in both modes. |
| `server/routes/devAuth.test.ts` | **New.** Tests the guard (enablement, loopback, host) and the endpoint against the in-memory test database. |

No changes were made to login/sign-up, the Navbar, the database migrations, the routes of
other features or any teammate's tests. No dependencies were added.

## 3. How to enable the temporary development user

Both flags must be set **before** starting the dev server:

- `DEV_USER_ENABLED=1` — enables the API-side adapter (also switches the server to the
  isolated `data/app.dev.db`).
- `VITE_DEV_USER=1` — enables the client-side lookup (read by Vite).

**Git Bash** (recommended in this repository):

```bash
cd /e/group_2_cm6311
DEV_USER_ENABLED=1 VITE_DEV_USER=1 npm run dev
```

**PowerShell:**

```powershell
cd E:\group_2_cm6311
$env:DEV_USER_ENABLED='1'; $env:VITE_DEV_USER='1'; npm run dev
```

**Command Prompt:**

```cmd
cd /d E:\group_2_cm6311
set DEV_USER_ENABLED=1 && set VITE_DEV_USER=1 && npm run dev
```

Then open <http://localhost:5173/projects> in the browser.

On the first start the server creates `data/app.dev.db` and applies all migrations to it
automatically. The file is gitignored (`data/*.db*`).

## 4. How to disable it

Run the dev server normally, without the flags:

```bash
npm run dev
```

The adapter's routes are then not mounted at all (the API answers `404`, exactly as if the
feature did not exist) and the Projects page behaves as before: "Sign in required".

## 5. Which user is used and how it is selected

The adapter uses a dedicated user identified by the email `development.user@cm6311.local`
(first name *Development*, last name *User*). On the first call the adapter creates the row
with the **existing** `users` schema (UUID primary key, no extra columns). The row's password
is a freshly generated random UUID per database: it is **not** a credential, it is never used
to sign in, and the account has no privileges whatsoever (the schema has no role or admin
concept for users).

The client never chooses the user: `GET /api/dev-auth/user` accepts no input and always
returns the server-side development user's ID. A client-supplied user ID (query string or
body) is ignored by design.

## 6. Is actual SQLite data used?

Yes. There are no hardcoded project lists or fake responses anywhere in this work:

- The development user is a real row in the `users` table (SQLite via better-sqlite3 +
  Drizzle, the same stack as the rest of the backend).
- Projects are created through the existing `POST /api/projects` route and stored in the
  `projects` table with their four default columns in the `columns` table.
- The Projects page and the Kanban board read from the existing Express API only.

Development-user mode runs against the isolated `data/app.dev.db` by default so that
development data never mixes with the shared `data/app.db` and so that migration
`0003_concerned_kitty_pryde.sql` (which drops the legacy `userSettings` table) is applied to a
fresh database with nothing to lose. The shared database is never opened in this mode unless
`DATABASE_PATH=data/app.db` is set explicitly.

## 7. What functionality was tested successfully

Covered by the new and updated automated tests:

- The Projects page shows a loading state while authentication is resolved, the
  "Sign in required" state when there is no user, and the project list for a signed-in user.
- Project creation uses the resolved user's ID and reloads the real list (existing tests).
- The adapter returns the same dedicated user on every call and persists the row in the
  database.
- The returned ID can be used to create real projects via the normal API, which are then
  listed for that user only — other owners' lists are unaffected.
- The four default Kanban columns are still created with each project (existing
  `projects.test.ts` coverage).

Manual browser walkthrough to perform with the flags enabled (section 3):

1. Open <http://localhost:5173/projects> — the page shows *My Projects* (not "Sign in
   required").
2. Click **Create Project**, enter a name, click **Create**.
3. The project appears in the list.
4. Click the card — the Kanban board opens with *To Do*, *In Progress*, *In Review* and
   *Done*.
5. Refresh the page — the project is still listed (it is a real database row).

## 8. Test results

Run the relevant suites with:

```bash
npx vitest run server/routes/devAuth.test.ts src/tests/auth.test.ts src/tests/ProjectsView.test.ts server/routes/projects.test.ts
```

And the type-check with:

```bash
npm run type-check
```

**Windows note:** run vitest from Command Prompt or PowerShell. Running it from Git Bash can
break Vitest's worker state (every suite fails to collect with `Cannot read properties of
undefined (reading 'config')`) because of the MSYS `/e/`-style path mount — the same run from
`cmd` passes.

Results as executed (vite 8.3.8, vitest 5.1.0, Node 24.20.0):

| Suite | Result |
| --- | --- |
| `server/routes/devAuth.test.ts` | **16/16 passed** |
| `src/tests/auth.test.ts` | **5/5 passed** |
| `src/tests/ProjectsView.test.ts` | **10/10 passed** |
| `server/routes/projects.test.ts` | **6/6 passed** |
| Full suite (`npm test`) | 155 passed / 35 failed / 2 todo — all 35 failures are pre-existing teammate suites (`schema.test.ts`, `userSettings.test.ts`, `requireAuth.test.ts`, `App.test.ts`, `api.test.ts`, …), unchanged by this work |
| `npm run type-check` | 56 errors, all pre-existing in teammate files; none in the adapter files |

The adapter tests verify:

- disabled by default (route not mounted, `404`);
- never enabled in production (`NODE_ENV=production` + flag ⇒ `404`);
- non-loopback connections rejected (`403`);
- remote `Host` headers rejected (`403`);
- local loopback connections with a local `Host` allowed;
- the user is created once, persisted, and always the same row;
- client-provided user IDs are ignored;
- the development user owns only its own projects.

## 9. Remaining security limitations

- The development user's ID is returned to any **loopback** caller while the mode is enabled
  — a deliberate trade-off for local testing; the ID is meaningless outside this machine's
  database. If the Vite dev server is exposed to the LAN (`--host`), browsers on the LAN can
  also obtain the development user ID through the proxy (the API-side connection is still
  loopback). Keep the dev server bound to `localhost` (the default) while the flag is on.
- The adapter does **not** add ownership enforcement to the board/issue routes (e.g.
  `GET /api/projects/:id` accepts any project ID). That is pre-existing behaviour belonging to
  the authentication teammate's work (server-side `requireAuth`), deliberately left untouched.
- Login/sign-up remain frontend-only simulations; this adapter does not change that.
- Migration `0003` still drops the legacy `userSettings` table whenever it is applied to
  `data/app.db`. This work avoids the hazard by defaulting development-user mode to an
  isolated database. If `data/app.db` holds settings that must survive, back it up before any
  normal `npm run dev` start (e.g. `cp data/app.db data/app.db.bak`).

## 10. Replacing/removing the temporary mode once real authentication lands

The adapter is deliberately shallow and easy to remove:

1. Delete `server/routes/devAuth.ts` and `server/routes/devAuth.test.ts`.
2. In `server/routes/index.ts`, remove the `devAuthRouter` import and the
   `if (isDevUserEnabled()) { apiRouter.use('/dev-auth', devAuthRouter) }` block.
3. In `server/db/index.ts`, restore the original single line
   `const sqlite = new Database('data/app.db')` (keep `DATABASE_PATH` if desired).
4. In `src/auth.ts`, delete the whole `if (import.meta.env.DEV && …)` block and replace the
   final `return null` with the real session lookup (e.g. a `GET /api/me` using the session
   cookie). The function's asynchronous signature already matches what the Projects page
   expects, so `ProjectsView.vue` needs no further changes.
5. Delete `src/tests/auth.test.ts` and revert the two `mockResolvedValue` calls in
   `src/tests/ProjectsView.test.ts` back to the real mechanism's mock, if appropriate.
6. `data/app.dev.db*` can be deleted at any time; it is gitignored.

With those steps, no trace of the development mechanism remains and production behaviour is
exactly as before.
