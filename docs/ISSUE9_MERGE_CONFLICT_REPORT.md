# Issue #9 — Merge Conflict Resolution & Real Authentication Integration Report

Branch: `sg-add-project` · Date: 2026-11-26

## 1. Git operation currently in progress

A **merge** is in progress (`.git/MERGE_HEAD` present; no `REBASE_HEAD` / `CHERRY_PICK_HEAD` / `BISECT_LOG`):

- `HEAD` (our branch): `6eb64d7` — "11"
- `MERGE_HEAD` (incoming): `6af109e` — "Merge branch 'cmc-fix-test-for-user' into 'Development'" (the team's latest Development, which brings the real authentication system)

`git pull origin Development` failed with "Pulling is not possible because you have unmerged files" because this merge was never completed. Nothing was committed, pushed, pulled, reset or aborted during this work.

## 2. Conflicting files identified

Unmerged (per `git ls-files -u`, stage 1/2/3):

| File | Our side (HEAD) | Incoming (Development) |
|---|---|---|
| `drizzle/meta/_journal.json` | journal ending at `0003_concerned_kitty_pryde` (our Issue #9 migration) | journal with `0003_dear_morph` + `0004_broken_hobgoblin` (Development's split migrations) |
| `server/routes/index.ts` | mounts temporary `devAuthRouter` | mounts real `authRouter` |
| `server/routes/projects.test.ts` | 2 test users (Edgar, Simon) | 1 test user |

Pre-existing committed conflict markers (from commit `6eb64d7`, not part of this merge):

- `src/types/settings.ts` — markers around `BaseSetting.get` (fixed, see §3)
- `drizzle/meta/0003_snapshot.json` — markers in a snapshot committed by an earlier bad merge (replaced with Development's version, see §3)

## 3. Conflicts resolved

1. **`server/routes/index.ts`** — kept the incoming `authRouter` (real auth), removed our temporary `devAuthRouter` mount. No dev-auth code remains.
2. **`drizzle/meta/_journal.json`** — adopted Development's migration history (`0003_dear_morph` → `0004_broken_hobgoblin`) and appended a new `0005_gentle_quasar` entry for the sessions table (see §6). Our `0003_concerned_kitty_pryde` migration was removed — it was a schema snapshot created by our Issue #9 "temp user" commit, superseded by Development's equivalent split migrations (same final schema, no data loss: `data/` contains no database files).
3. **`drizzle/meta/0003_snapshot.json`** — replaced the marker-corrupted content with Development's version (matches `0003_dear_morph.sql`).
4. **`server/routes/projects.test.ts`** — fully rewritten for session-based auth (see §7) while preserving every test intent from both sides (creation, four default columns, ownership filtering, 400 validation, 204 delete, 404).
5. **`src/types/settings.ts`** — removed the committed conflict markers; kept the Settings branch's `get?: () => Promise<any>` signature, which is what `UserSettingsPanel.vue` consumes (`setting.get().then(...)`).

## 4. Conflicts remaining

None. `git diff --check` reports no conflict markers or whitespace errors anywhere in the working tree (only cosmetic LF/CRLF warnings on Windows).

Outstanding team-level items (not conflicts, but worth flagging before the MR):

- **Board/issue endpoints are still open.** `GET/POST /api/columns` and `/api/issues` (Board team routes) remain unauthenticated. Project-level data is protected (`/api/projects/*` now requires the owner's session), and the board's project lookup goes through the protected route, but a caller who knows a `columnId` can still read columns/issues directly. Protecting them requires a change to the Board team's routes, which is outside Issue #9's ownership.
- **Passwords are stored and compared in plain text** in `server/routes/users.ts` and `server/routes/auth.ts`. This is the team's current design (their tests depend on it) and was left untouched. The Login branch's `hashPassword`/`verifyPassword` utilities exist but were not wired in, to avoid breaking the team's new `auth.test.ts` / `users.test.ts`.
- **`drizzle/0005_gentle_quasar.sql` was hand-written** (drizzle-kit could not be executed in this session). It matches `server/db/schema/sessions.ts` exactly; run `npm run db:generate` once to confirm drizzle-kit emits no additional changes (see §9).

## 5. Temporary authentication functionality removed

- ❌ `server/routes/devAuth.ts` (deleted) — temporary dev-user adapter and `GET /api/dev-auth/user` endpoint
- ❌ `server/routes/devAuth.test.ts` (deleted)
- ❌ `docs/ISSUE9_DEV_USER_REPORT.md` (deleted)
- ❌ `src/tempauth.ts` (deleted) — temporary client adapter
- ❌ `src/auth.ts` temporary dev-user block (`VITE_DEV_USER`, `/api/dev-auth/user` fetch) — replaced by the real session lookup (see §6)
- ❌ `DEV_USER_ENABLED` / dev database switch in `server/db/index.ts` — restored to the original plain `data/app.db` setup
- ❌ `drizzle/0003_concerned_kitty_pryde.sql` (deleted) — our Issue #9 migration, superseded by Development's migrations

Verified: no references to `devAuth`, `dev-auth`, `DEV_USER`, `VITE_DEV_USER`, `tempauth`, `app.dev.db` or `DATABASE_PATH` remain anywhere in the repository. No database files were touched or deleted (`data/` contains only `.gitkeep`).

## 6. Real authentication integration status

The team's real authentication system was found and adopted in full:

- **`POST /api/auth/login`** (`server/routes/auth.ts`, teammate's) — preserved verbatim, now **also creates a server-side session** (hashed token in a new `auth_sessions` table, original token in an HttpOnly `session` cookie).
- **Session infrastructure** (`server/utils/session.ts` + `server/db/schema/sessions.ts`) — restored from the team's own `Login` branch (Ciaran's implementation, unmodified), along with its test file. `server/middleware/requireAuth.ts` was already in Development; it now works (its missing `session.ts` dependency exists again) and its nine unit tests can run.
- **`POST /api/auth/logout`** — revokes the session server-side and clears the cookie (added to the team's `authRouter`).
- **`GET /api/auth/me`** — returns the session's `userId` via `requireAuth`; used by the client to restore the signed-in user after a refresh.

Projects Page integration:

- [src/auth.ts](src/auth.ts) (our adapter, rewritten): `getCurrentUserId()` calls `GET /api/auth/me` and returns `null` when there is no valid/expired session. **No temporary fallback remains.**
- [src/views/ProjectsView.vue](src/views/ProjectsView.vue): resolves the session on mount (loading → sign-in/projects states); lists only the authenticated user's projects; a 401 at any point (expired session) returns the page to the "Sign in required" state; the sign-in state now links to `/login` and `/signUp`.
- **Backend authorisation** ([server/routes/projects.ts](server/routes/projects.ts)): every project route requires a valid session via the team's `requireAuth` middleware. Ownership is **derived from `req.userId`** — a client-supplied `ownerId` is ignored. Listing returns only the session user's projects; `GET /:projectId` and `DELETE /:projectId` return 404 (never 403) when the project belongs to someone else, so existence is not leaked.
- **Project creation** sends only `{ name }`; the four default Kanban columns are still created in the same transaction, and project→board navigation is unchanged.
- **Logout** ([src/components/layout/AppNavbar.vue](src/components/layout/AppNavbar.vue)): a "Log out" button (desktop + mobile menu) appears when a session exists, calls `POST /api/auth/logout` and reloads the app in the signed-out state. No button is shown while signed out.
- **Login/signup flows** (teammate's `useLogin.ts`, `Login.vue`, `SignUp.vue`, `useSignUp.ts`) are untouched; the session cookie is set by the browser automatically on login.

One deliberate deviation from the team's `requireAuth.ts`: it now parses the `Cookie` header itself when `req.cookies` is not populated (a `readCookie` fallback), because `cookie-parser` could not be installed in this session. Interface (`SESSION_COOKIE_NAME`, 401 statuses, error messages, `req.userId`) and all nine of its unit tests are unaffected. If the team later installs `cookie-parser`, `req.cookies` takes priority and behaviour is identical.

## 7. Files modified and why

**Removed (our temporary Issue #9 code):**
- `server/routes/devAuth.ts`, `server/routes/devAuth.test.ts`, `src/tempauth.ts`, `docs/ISSUE9_DEV_USER_REPORT.md`, `drizzle/0003_concerned_kitty_pryde.sql`

**Our Issue #9 code, adapted to real auth:**
- `src/auth.ts` — real session lookup replaces the dev-user fetch
- `src/views/ProjectsView.vue` — session-driven auth state, session-only create, 401 handling, login link
- `src/api.ts` — `getCurrentUser()`, `logout()`; `createProject`/`getProjects` no longer send `ownerId`; errors carry `status`
- `src/tests/auth.test.ts`, `src/tests/ProjectsView.test.ts`, `src/tests/AppNavbar.test.ts` — rewritten for the real adapter, session-based create, expired-session state and logout
- `server/routes/projects.ts` — `requireAuth` on all routes; ownership from `req.userId`
- `server/routes/projects.test.ts` — rewritten: registers/logs in two users, uses session cookies, verifies 401 without session, spoofed `ownerId` is ignored, cross-user isolation (read/delete), default columns, 400/204/404 behaviour

**Team files, minimum necessary changes:**
- `server/routes/index.ts` — conflict resolved (auth in, dev-auth out)
- `server/routes/auth.ts` — login now creates the session cookie; `POST /logout` and `GET /me` added (login validation/behaviour preserved)
- `server/middleware/requireAuth.ts` — added the `readCookie` header fallback (see §6)
- `server/db/schema/index.ts` — one line: export the restored `sessions.ts`
- `server/db/index.ts` — restored to original (dev DB switch removed)
- `server/test/testApp.ts` — cookie support: calls accept an optional `Cookie` header and return `Set-Cookie` values (uses `node:http` because `fetch` forbids the `Cookie` header name)
- `server/routes/projectSettings.test.ts` — directly affected by Issue #9: project creation now authenticates via a session cookie; this also fixes a pre-existing syntax error (`await` inside a non-async `beforeEach`) that stopped this file compiling
- `src/components/layout/AppNavbar.vue` — logout button (Issue #9 logout requirement)
- `src/types/settings.ts` — removed conflict markers committed by an earlier bad merge (Settings branch's `Promise` signature kept)
- `drizzle/meta/_journal.json`, `drizzle/meta/0003_snapshot.json` — conflict resolutions per §3

**New files (team's own code restored, plus one migration):**
- `server/utils/session.ts` + `server/utils/session.test.ts` — restored verbatim from the team's `Login` branch
- `server/db/schema/sessions.ts` — restored verbatim from the team's `Login` branch
- `drizzle/0005_gentle_quasar.sql` + `drizzle/meta/0005_snapshot.json` — `auth_sessions` table migration (hand-written to match the restored schema; see §4)

## 8. Tests executed and results

⚠️ **Not run in this session.** The environment's permission mode blocked `npm`, `node`, `npx` and all binaries, and `node_modules` currently contains only `@vitest` — so `npm install`, `npm test`, type-checking and `drizzle-kit` could not be executed here.

Written/updated and awaiting execution (`npm test` runs both projects — server and web):

- `server/routes/projects.test.ts` — session-based project route tests (auth required, spoofed-ownerId ignored, cross-user isolation, default columns, validation, delete, 404s)
- `server/routes/auth.test.ts` (team) — expected to still pass: login validation/behaviour preserved; the extra `Set-Cookie` header is ignored by its assertions
- `server/middleware/requireAuth.test.ts` (team) — expected to pass for the first time: `session.ts` and the `sessions` table now exist; `readCookie` was checked against all nine cases by hand
- `server/utils/session.test.ts` (team, restored) — unit tests for the session utility
- `server/routes/projectSettings.test.ts` (team, directly affected) — updated to authenticate; assertions unchanged
- `src/tests/auth.test.ts` — real adapter: returns user id / null on 401 / null when unreachable
- `src/tests/ProjectsView.test.ts` — loading, sign-in state, listing, empty state, API error, **expired-session → sign-in state**, trimmed-title create (name only), validation, duplicate-submit guard, create-failure, board links
- `src/tests/AppNavbar.test.ts` — existing link/menu tests plus logout hidden/shown/clicked

Manual verification performed without running code: no conflict markers (`git grep`), no whitespace errors (`git diff --check`), no remaining temp-auth references, `requireAuth` behaviour matches every assertion in the team's test file.

## 9. Exact Git commands to run next

```bash
# 1. Install dependencies (node_modules is currently empty)
npm install

# 2. Run the full test suite (server + web)
npm test

# 3. Type-check (same thing CI runs)
npm run type-check

# 4. (Optional but recommended) confirm the hand-written sessions migration
#    matches the schema. It should report "No schema changes" — if it emits
#    a new 0006 migration, review it before continuing.
npx drizzle-kit generate

# 5. Stage everything, including the conflict resolutions
git add -A

# 6. Confirm the merge state is clean before committing
git status            # expect: no UU entries, no untracked files
git diff --check      # expect: no output (CRLF warnings are cosmetic)

# 7. Complete the merge (this commits the merge of 6af109e into sg-add-project)
git commit

# 8. Afterwards, as normal:
git push origin sg-add-project
```

**Readiness for a merge request:** the integration is complete and all conflicts are resolved; Issue #9 is ready for an MR once steps 1–3 pass locally. If any test fails, fix or revert that specific change and re-run before committing.
