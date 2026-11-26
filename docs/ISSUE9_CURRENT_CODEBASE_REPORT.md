# Issue #9 — Current Codebase Inspection Report

**Branch:** `sg-add-project-page` · **Date:** 2026-11-26 · **Inspection-only (no code changes made)**

Purpose: hand over an accurate picture of the current repository to the AI assistant that will implement Issue #9 (Create and Manage Multiple Projects — FR1, DR9) on this fresh branch.

---

## PART 1 — GIT AND REPOSITORY STATUS

| Question | Answer |
|---|---|
| Current branch | `sg-add-project-page` |
| HEAD commit | `6af109e5f81e1f274c50d1199f8d05c1bb4d63fb` — "Merge branch 'cmc-fix-test-for-user' into 'Development'" |
| Working tree | **Clean** (`nothing to commit, working tree clean`) |
| Merge in progress? | **No** — no `MERGE_HEAD`, no conflict markers, `git diff --check` clean |
| Branch base | Local `development` points to the **same commit** (`6af109e`) → branch is based directly on local `development` |
| Local `development` vs `origin/Development` | **Identical** — both `6af109e`; branch is based on the latest known Development |
| Latest auth changes present? | **Yes** — `server/routes/auth.ts`, `server/routes/auth.test.ts`, `src/views/useLogin.ts` (real API login) are all in this commit |
| Old Issue #9 branch | `sg-add-project` still exists locally and on origin (`49db437 "reslove conflict"`). It contains the earlier Projects Page implementation entangled with a temporary dev-user auth system and merge conflicts. **Do not copy files or code from it.** |

Nothing was fetched, merged, rebased or committed during inspection.

---

## PART 2 — CURRENT PROJECT OVERVIEW

### Stack (verified from `package.json`)

| Layer | Technology | Version |
|---|---|---|
| Frontend framework | Vue (Composition API, `<script setup>`) | ^3.5.44 |
| Build tool | Vite | ^8.3.6 |
| Router | vue-router (history mode) | ^5.5.1 |
| Styling | Tailwind CSS via `@tailwindcss/vite` + `@theme` tokens | ^4.3.5 |
| Backend | Express | ^5.3.0 |
| Database | SQLite via better-sqlite3 + Drizzle ORM + `migrate()` migrator | better-sqlite3 ^13.1.1, drizzle-orm ^0.45.4 |
| Migrations | drizzle-kit (generate only; runtime uses `drizzle-orm/better-sqlite3/migrator`) | ^0.31.11 |
| Validation | zod (used **only** in `server/routes/teams.ts`) | ^4.6.7 |
| Language | TypeScript | ~6.0.3 |
| Tests | Vitest (2 projects: node + happy-dom), @vue/test-utils | ^5.1.0, ^2.5.1 |
| Lint/format | ESLint + Prettier | ^10.14.0 / ^3.10.1 |

**Not present:** Supabase, Pinia, axios, cookie-parser, helmet, express-session, JSON Web Tokens, any auth store library.

### npm scripts

`dev` (concurrently runs `dev:api` + `dev:web`), `dev:web` (vite), `dev:api` (`tsx watch server/index.ts`), `db:push`, `db:studio`, `db:generate`, `build` (`vue-tsc -b && vite build`), `preview`, `test` (`vitest run`), `test:watch`, `test:coverage` (fails below **60%** statement/branch/function/line coverage), `lint`, `lint:fix`, `format`, `format:check`, `type-check` (`vue-tsc -b`), `check` (lint + format + type-check + coverage).

### Architecture (verified)

```
Browser (Vue SPA)
  └─ src/main.ts → createApp(App).use(router).mount('#app')
       └─ src/App.vue → <AppNavbar/> + <KanbanBoard projectId=""/> + <RouterView/> + <AppFooter/>
            └─ views (HomeView, Login, SignUp, UserSettingsView, legal pages)
  └─ src/api.ts — typed fetch wrapper `request<T>()`; calls relative /api/* URLs
Vite dev server (port 5173, proxy /api → http://localhost:3001 — vite.config.ts)
Express API (server/index.ts, port 3001, express.json only, no other middleware)
  └─ server/routes/index.ts `apiRouter` mounts routers under /api:
       /users · /posts · /user-settings · /project-settings · /teams · /columns · /projects · /issues · /auth
  └─ server/db/index.ts — better-sqlite3 file `data/app.db`, WAL, foreign_keys ON,
       drizzle schema, `migrate(db, { migrationsFolder: 'drizzle' })` on startup
SQLite (data/app.db — file does not exist yet; created+migrated on first server start)
```

### Folder structure relevant to Issue #9

```
server/db/schema/          users, posts, projects, columns, issues, types, icons,
                           teams, teamMembers, userSettings, projectSettings,
                           relations.ts, index.ts (barrel)
server/routes/             auth, users, posts, projects, columns, issues, teams,
                           projectSettings, userSettings + *.test.ts
server/middleware/         requireAuth.ts (+test), requireTrustedOrigin.ts (+test)  ← unused dead code
server/services/           teams.ts, teamMembers.ts
server/test/               testApp.ts (HTTP harness), testDb.ts (in-memory DB)
src/views/                 HomeView, Login, SignUp, UserSettingsView, useLogin.ts,
                           useSignUp.ts, legal pages
src/components/            KanbanBoard.vue, kanbanBoard.ts, SettingField.vue,
                           UserSettingsPanel.vue, layout/ (AppNavbar, AppFooter, AuthLayout)
src/api.ts                 typed fetch wrapper
src/router/index.ts        route table
src/tests/                 App, AppFooter, AppNavbar, api, kanbanBoard tests
src/style.css              Tailwind import + @theme design tokens
drizzle/                   0000–0004 migrations + meta/ (journal + snapshots)
```

---

## PART 3 — REAL AUTHENTICATION SYSTEM (HIGHEST PRIORITY)

### 3.1 Frontend authentication (verified)

| Concern | Finding |
|---|---|
| Registration | `src/views/SignUp.vue` + `src/views/useSignUp.ts` → `api.createUser()` → `POST /api/users`; on success shows message and `router.push('/')`. **No auto-login, no state stored.** |
| Login | `src/views/Login.vue` + `src/views/useLogin.ts` → `api.login({ email, password })` → `POST /api/auth/login`; on success `router.push('/')` (`Login.vue` line 21). |
| Login success determination | HTTP 200; response `{ user: { id, firstName, lastName, email, createdAt } }` (`LoginResponse` type in `src/api.ts` lines 24–26). |
| Current-user retrieval | **Does not exist.** No composable/store/service. Proof: `src/components/UserSettingsPanel.vue` line 8–9 has `//TODO: get userId` and hardcodes `const userId = 'userIdHere'`. |
| Auth state representation | **None.** No localStorage/sessionStorage/Pinia usage anywhere in `src/` (verified by grep). |
| Async current-user lookup | N/A — not implemented. |
| Loading/error handling | Per-form only: `useLogin` shows `message`/`successMessage`; no global auth loading. |
| Sessions survive refresh? | **No** — nothing is persisted; the backend also stores nothing (see 3.2). |
| Logout | **Does not exist** (no endpoint, no UI, no state to clear). |
| Expired-session reaction | N/A — no sessions exist. |

**Precise interface the Projects Page could use today:** `api.login()`'s returned user — and nothing else. There is no current-user API, so a frontend lookup must be created as part of Issue #9 integration.

### 3.2 Backend authentication (verified)

| Concern | Finding |
|---|---|
| Auth routes | `server/routes/auth.ts` — **only** `POST /auth/login` (mounted at `/api/auth` in `server/routes/index.ts` line 23). No logout, no session/me endpoint. |
| Session creation | **None.** `auth.ts` compares `user.password !== password` (plaintext, line 35) and returns the public user. No cookie is set, no session row is stored. |
| Session verification | **None active.** `server/middleware/requireAuth.ts` exists and declares `req.userId` (via `declare module 'express-serve-static-core'`), but it **imports `../utils/session.ts`, which does not exist**, reads `req.cookies` (cookie-parser is not installed and no server middleware populates it), and is **imported by zero routes** (verified by grep across `server/`). |
| Session invalidation | None. |
| Session DB schema | **No `sessions`/`auth_sessions` table** in `server/db/schema/` or migrations. `server/middleware/requireAuth.test.ts` imports `sessions` from the schema and `../utils/session.ts` — both missing — so **this test file cannot currently load/run**. |
| Cookie configuration | None. |
| Password storage | **Plaintext.** `server/routes/users.ts` inserts the raw `password`; `auth.ts` compares raw values. (A hashed-password system exists only on the unmerged `Login` branch of teammate Ciaran — `hashPassword`/`verifyPassword` in `server/utils/password.ts` there — and is not in Development.) |
| Auth middleware | `requireAuth.ts` + `requireTrustedOrigin.ts` exist but are **dead code** (requireTrustedOrigin additionally throws unless `APP_ORIGIN` env is set). |
| Protected routes | **None.** All 9 route groups are anonymous. |
| Verified identity for handlers | **None.** The only "identity" patterns are client-supplied: `ownerId` in `POST /api/projects`, `:userId` in `/api/user-settings/:userId`, and `x-user-id` request header in `server/routes/teams.ts` (`getActingUserId`, line 20–22). **Do not adopt the `x-user-id` pattern** — it is unverified client input. |

### 3.3 Authentication security assessment

| Check | Status |
|---|---|
| Passwords hashed | ❌ Plaintext (team's current design; their tests `auth.test.ts`/`users.test.ts` depend on it) |
| HttpOnly session cookies | ❌ None |
| Secure/SameSite cookie attributes | ❌ None |
| Session expiry checked | ❌ No sessions |
| Unauthenticated requests rejected | ❌ Nothing is protected |
| CSRF protection for cookie state changes | ❌ N/A (no cookies), and no Origin checks are applied anywhere |
| Client-supplied IDs can bypass auth | ⚠️ **Yes, everywhere** — `ownerId` on project creation, URL `userId` on settings, `x-user-id` on teams. There is no server-side verification of identity at all |
| Old temporary auth remains | ✅ None on this branch — no `devAuth`, no `DEV_USER_ENABLED`, no `VITE_DEV_USER` (verified by grep) |

**Important distinction:** the login/signup UX (real forms, real API) is genuinely implemented; what is missing is the *session layer* (create/verify/revoke, cookie, middleware wiring, current-user lookup). This is a **Critical blocker** for Issue #9's "derive ownership from the verified session" requirement.

### 3.4 Required authentication integration (what Issue #9 will need — NOT implemented yet)

1. **Frontend current-user lookup** — a small module (e.g. a new `src/auth.ts` we own) calling a backend "who am I" endpoint; asynchronous; returns `userId` or `null`.
2. **Backend session middleware** — the team's `requireAuth.ts` is the intended mechanism (it sets `req.userId`), but its missing `session.ts` dependency, missing `sessions` table + migration, missing cookie parsing and missing route wiring all need completing — or the team must be consulted. This is teammate architecture: any completion must reuse their design (`SESSION_COOKIE_NAME = 'session'`, `req.userId`, `getSession`), not invent a parallel system.
3. **Verified owner ID** — from `req.userId` after middleware, never from the request body.
4. **Unauthenticated users** — Projects Page shows a sign-in state; backend returns 401.
5. **Expired sessions** — 401 → frontend returns to sign-in state.
6. **Router guard** — not strictly required; a page-level async auth state (loading → signed-in/signed-out) matches the current app style (there are no guards for anything today). The board route should at least not crash without auth (server 401 shows in board's error state).
7. **Missing functionality that blocks Issue #9** — session creation on login, a current-user endpoint, and logout (all of §3.2 above).

---

## PART 4 — DATABASE SCHEMA AND MIGRATIONS

`drizzle.config.ts`: dialect `sqlite`, schema `./server/db/schema`, out `./drizzle`, db `data/app.db`.
`server/db/index.ts`: opens `data/app.db` (does not exist yet — `data/` is empty), WAL + foreign keys ON, runs `migrate()` on startup.

### 4.1 Schema-defined tables (from `server/db/schema/*.ts`)

| Table (DB name) | PK | Key columns | FKs / cascade | Purpose |
|---|---|---|---|---|
| `users` | `id` text (UUID via `$defaultFn`) | `first_name`, `last_name`, `email` (unique), `password`, `created_at` | — | App users |
| `posts` | `id` integer autoincrement | `title`, `body`, `published`, `author_id`, `created_at` | `author_id` → users (cascade) | Legacy demo posts |
| `user_settings` | `user_id` text | `settings` (json), `updated_at` | `user_id` → users (cascade) | Per-user settings |
| `project_settings` | `project_id` text | `settings` (json), `updated_at` | **FK commented out** in `projectSettings.ts` | Per-project settings |
| `projects` | `id` text (UUID) | `name`, `created_at`, `updated_at`, `owner_id` NOT NULL | `owner_id` → users (**cascade delete**) | Projects — single owner only |
| `columns` | `id` text (UUID) | `name`, `project_id`, `position` int, `created_at` | `project_id` → projects (cascade) | Kanban columns |
| `issues` | `id` text (UUID) | `name`, `description`, `context`, `column_id`, `created_at`, `updated_at`, `due_date`, `assignee_id`, `importance_weight`, `position` real, `type_id` | `column_id` → columns (cascade); `assignee_id` → users (set null); `type_id` → types (cascade) | Kanban cards |
| `types` | `id` text (UUID) | `title`, `project_id`, `colour_hex` int, `icon_id` | `project_id` → projects (cascade); `icon_id` → icons (cascade) | Issue types (customised fields) |
| `icons` | `id` text (UUID) | `title`, `alt_text`, `image_loc` | — | Icons for issue types |
| `teams` | `id` text (UUID) | `title`, `description`, `owner_id`, `created_at` | `owner_id` → users (cascade) | Teams (unrelated to projects) |
| `team_members` | composite (`team_id`,`user_id`) | `role` enum (developer/senior_developer/project_manager/admin) | both → teams/users (cascade) | Team membership only — **no project membership table exists** |

Relations defined in `relations.ts`: users↔posts, projects→columns (many), columns→issues, issues→type. There is **no sessions table**.

### 4.2 Migration verification

Journal (`drizzle/meta/_journal.json`) registers 5 entries:

| # | Tag | Creates/changes |
|---|---|---|
| 0000 | `noisy_proemial_gods` | legacy `users` (int id, name), `posts` |
| 0001 | `short_fantastic_four` | `team_members`, `teams`; recreates `users` (text UUID, first/last_name, password), recreates `posts` (text author_id) |
| 0002 | `funny_mimic` | legacy `userSettings` table |
| 0003 | `dear_morph` | `columns`, `user_settings`, `project_settings`, `projects`; **drops** legacy `userSettings` |
| 0004 | `broken_hobgoblin` | `icons`, `types`, `issues` |

Findings:
- ✅ Project tables (`projects`, `columns`) have migrations.
- ❌ **No session-table migration** (consistent with the missing schema).
- ⚠️ **Orphan migration files** exist but are NOT in the journal and therefore never run: `drizzle/0001_youthful_white_queen.sql`, `drizzle/0003_flaky_stingray.sql` (pre-existing on Development; leave untouched).
- ⚠️ Destructive operations: `0002` creates and `0003` drops `userSettings` (migration-history artifact, applied in order so it works on a fresh DB).
- ✅ Schema matches the migration history except `types`' `project_id`/`icon_id` FKs and `issues.assignee_id`/`type_id` FKs — **note:** `0004_broken_hobgoblin.sql` declares these FKs, but they may not be enforced if the applied order… (they are enforced — verify at runtime).
- **For Issue #9:** completing sessions requires **one new migration** for the sessions table (only if the team's session design is adopted); otherwise **no migration is needed** — `projects`, `columns`, `issues` tables already exist.
- Runtime DB verification: `data/` contains no `app.db` (fresh). No database-changing commands were run.

### 4.3 Project-to-Kanban relationship (DR9)

- **No separate `boards` table** — one project *is* one board.
- Columns belong to a project via `columns.project_id` (cascade delete).
- Issues belong to a column via `issues.column_id`; types/icons belong to a project.
- **Default columns on creation:** ✅ `server/routes/projects.ts` `POST /` creates the 4 default columns ("To Do", "In Progress", "In Review", "Done") in the same transaction as the project.
- Board data is retrieved by project ID: `GET /api/projects/:projectId` returns the project **with nested sorted columns and nested sorted issues** (used by the Kanban board).
- Database enforces one-board-per-project implicitly (columns reference exactly one project). **DR9's board half is structurally satisfied; the missing halves are title-listing UI, members, and customised fields (Part 6).**

---

## PART 5 — EXISTING PROJECT BACKEND FUNCTIONALITY

Source: `server/routes/projects.ts` (authorship: Board team — Noah Williams, formatting by Ciaran). Mounted at `/api/projects`.

| Method | Path | Purpose | Auth | Body / params | Response |
|---|---|---|---|---|---|
| GET | `/api/projects` | List **all** projects (unfiltered) | none | — | `Project[]` |
| GET | `/api/projects/:projectId` | Project + sorted `columns[]` (each with sorted `issues[]`) | none | `projectId` | `Project & { columns: (Column & { issues: Issue[] })[] }`; 404 if missing |
| POST | `/api/projects` | Create project + 4 default columns (transaction) | none | `{ name, ownerId }` — both required (400 if missing); `ownerId` **trusted from the client** | 201 `Project` |
| DELETE | `/api/projects/:projectId` | Delete (any caller) | none | `projectId` | 204 |
| PATCH/PUT | — | **No update endpoint** | | | |
| Membership | — | **No membership endpoints** | | | |

Related but separate: `GET/PATCH /api/project-settings/:projectId` (`projectSettings.ts`), `GET/POST /api/columns*`, `PATCH/DELETE /api/columns/:columnId` (`columns.ts`), `GET/POST /api/issues*`, `PATCH/DELETE /api/issues/:issueId` (`issues.ts`), `POST /api/teams`, `POST /api/teams/:teamId/members` (`teams.ts`).

### Critical ownership questions (current behaviour)

| Question | Answer |
|---|---|
| Can a user list only their own projects? | ❌ GET / lists **all** projects |
| Does the backend derive ownership from a verified session? | ❌ No session exists |
| Does the backend trust a client-supplied `ownerId`? | ✅ **Yes** — POST body `ownerId` is stored verbatim |
| Can one user read another's project? | ✅ Yes (no checks) |
| Can one user delete another's project? | ✅ Yes (no checks) |
| Are column/issue endpoints protected by project permissions? | ❌ Fully anonymous |
| Can project members access shared projects? | N/A — memberships don't exist |
| Is the project creator automatically its owner? | Only because the client happens to send their own id — not enforced |

**Existing tests:** `server/routes/projects.test.ts` — 4 tests (create+return, 400 validation, 204 delete, 404 unknown) with a single user inserted directly via `db`; no auth, no multi-user isolation, no default-columns test. `columns.test.ts` / `issues.test.ts` (Board team) insert users/projects directly via `db` and call endpoints unauthenticated — **these will need authentication added if/when the routes become protected** (or the routes stay open).

**What Issue #9 must add:** session-gated listing scoped to the owner, session-derived `ownerId` on creation (ignore client value), owner-only read/delete, tests for cross-user isolation. The `GET /:projectId` nested board payload should be preserved — the Kanban board depends on it.

---

## PART 6 — PROJECT MEMBERS AND CUSTOMISED FIELDS

### Project members — status: MISSING

- `team_members` links users to **teams**, not projects. Teams (`teams.ts`, `POST /api/teams`, `POST /api/teams/:teamId/members` with zod validation and the unverified `x-user-id` header) are a separate feature.
- **No `project_members` table, no membership API, no ownership-vs-member distinction.** A project has exactly one `owner_id`.
- DR9's "stores … members" is unmet and likely needs **team clarification** (per-project member table vs. linking a team to a project) plus a schema change.

### Customised fields — status: PARTIAL (data model only)

- The `types` + `icons` tables model per-project issue types with colour and icon — the closest thing to customised fields.
- **No API routes exist for `/api/types` or `/api/icons`** (not in `server/routes/index.ts`), and no UI components create/edit them. They exist as schema + migration only.
- No other custom-field schemas exist.
- DR9's "customised fields" is unmet end-to-end and needs team clarification about scope (e.g. issue types per project vs. arbitrary fields).

---

## PART 7 — FRONTEND ROUTING AND NAVIGATION

Source: `src/router/index.ts` (author: Ciaran).

| Path | Name | Component | Auth requirement | Purpose |
|---|---|---|---|---|
| `/` | `home` | `HomeView` (lazy? no — eager) | none | Demo home (users/posts CRUD demo) |
| `/settings` | `settings` | lazy `UserSettingsView.vue` | none | Settings page |
| `/signUp` | `SignUp` | lazy `SignUp.vue` | none | Registration |
| `/login` | `Login` | `Login.vue` | none | Login |
| `/terms` | `TermsOfService` | lazy | none | Legal |
| `/privacy` | `PrivacyPolicy` | lazy | none | Legal |

- ❌ **No `/projects` route and no Projects Page component exists** on this branch.
- ❌ No project/board routes.
- Navbar (`AppNavbar.vue`, created by us (`sensg9527`) in `5628120`, modified by Jack in `1a69253`): navLinks = Home `/`, Settings `/settings`, `Projects` (**no href → hidden by the "no dead links" filter**), `Board` (hidden), `Settings` (duplicate, hidden). So the Projects link is *prepared but intentionally hidden*.
- No login-state-driven navigation, no route guards anywhere.
- `App.vue` renders `<KanbanBoard projectId="" />` **globally above `<RouterView/>`** — every page shows the board (demo columns on Home). Adding a dedicated board route/view must consider removing or gating this global render (Board team's territory).
- Smallest routing changes for Issue #9: add `/projects` route + component; add `href: '/projects'` to the navbar entry; optionally a `/projects/:projectId` board route using the existing `KanbanBoard` with `props: true`.

---

## PART 8 — EXISTING KANBAN BOARD

- `src/components/KanbanBoard.vue` — presentational; `defineProps<{ projectId: string }>()`; renders `isLoading` / `error` / board states.
- `src/components/kanbanBoard.ts` — `useKanbanBoard(projectId: string | (() => string))` composable:
  - `fetchBoard()` calls `api.getProject(projectId)` (project includes sorted columns), then `api.getIssues(column.id)` per column; sorts by `position`.
  - **Demo data**: `DEFAULT_COLUMNS` + two sample `DEFAULT_ISSUES` are the *initial state* and are shown when `projectId === ''` (fetch skipped) — this is why Home shows a demo board.
  - Real DB data: ✅ when given a real `projectId` it uses `GET /api/projects/:projectId` + `GET /api/issues/:columnId`.
  - Loading/errors: simple text states; error = thrown message.
  - No auth awareness (no cookies, no user handling).
- Reusability: ✅ The board is already prop-driven by project ID — **Issue #9 can reuse `KanbanBoard` unchanged**; only a route/view that passes the selected `projectId` is needed.
- Tests: `src/tests/kanbanBoard.test.ts` (3 tests: fallback title/default columns with empty id, fetch+sort, error). Fully mocks `../api`.

---

## PART 9 — UI DESIGN AND REUSABLE COMPONENTS

- **Design tokens** (`src/style.css`, Tailwind v4 `@theme`): `--color-brand: #c64a00` (**burnt orange**, not blue), `--color-brand-hover: #a83b00`, page `#f3f5f7`, text `#17212b`/`#475467`, border `#e1e5ea`, background white. Font: Arial/Helvetica.
- **Shared components:**
  - `AppNavbar.vue` — sticky gray-900 header, brand logo link, mobile hamburger menu, `aria-current`, `aria-expanded`, `aria-controls` accessibility.
  - `AppFooter.vue`, `AuthLayout.vue` (auth pages: title/subtitle, form slot, footer link + `navigate` emit).
  - `SettingField.vue`, `UserSettingsPanel.vue` (settings form patterns).
  - `KanbanBoard.vue` (board UI: rounded-xl cards, stone palette, grid columns).
- **Reusable style patterns:** `.card`, `.btn`, `.form-*`, `.issue-card` live in `src/assets/css/auth.css` (loaded globally once any auth view imports it); the board/settings views mostly use Tailwind utility classes directly. There is **no modal component, no shared loading/spinner component**.
- **Responsive conventions:** `md:` breakpoints for nav, `sm:grid-cols-2 lg:grid-cols-3` card grids in past views; mobile menu pattern.
- **Accessibility conventions:** `aria-current` on nav, `aria-invalid`/`aria-describedby` + `role="alert"` on form errors, `sr-only` labels, `focus-visible:ring-2` focus rings, ESC closes the mobile menu.
- For the Projects Page: reuse the navbar pattern, `.card`/`.btn` styles, Tailwind utilities, brand tokens, the `RouterLink`-card pattern; a clean SaaS-style card grid fits the existing palette.

---

## PART 10 — TESTING AND CODE QUALITY

- **Test projects** (`vitest.config.ts`): `server` (node env, `server/**/*.test.ts`) and `web` (happy-dom, `src/**/*.test.ts`). Coverage: provider v8, thresholds **60%** on all four metrics (`test:coverage` fails below them).
- **Server tests present:** auth, users, posts, columns, issues, projects, teams, userSettings, projectSettings, middleware (`requireAuth.test.ts`, `requireTrustedOrigin.test.ts`), services (teams, teamMembers), db (users, userSettings).
- **Web tests present:** App, AppFooter, AppNavbar, api, kanbanBoard. **No login/signup component tests** exist (neither `useLogin.test.ts` nor `Login.test.ts`).
- **Patterns:** backend tests use `vi.mock('../db/index.ts', () => import('../test/testDb.ts'))` + `startTestServer()` (real router over HTTP on a random port, in-memory SQLite built from the real migrations via `migrate()`). Frontend tests mount components and `vi.mock('../api', …)`.
- **Database isolation:** in-memory per test file; `resetDb()` deletes `posts`, `users` (+`sqlite_sequence`) — cascades handle the rest. Tests never touch `data/app.db`.
- **Issue #9 behaviours already tested:** nothing Issue #9-specific — no Projects Page tests, no ownership/permission tests.
- **Tests we must create:** ProjectsView (loading/sign-in/empty/list/create/errors/expired-session/links), project API client methods, backend session-gated project tests incl. **cross-user isolation** (user A vs user B sessions), and update any navbar tests when the Projects link goes live.
- **Known pre-existing problems (verified by inspection, not by running):**
  1. `server/middleware/requireAuth.test.ts` imports `sessions` from schema and `../utils/session.ts` — **both missing → this test file fails to load**, and it would drag down the whole `server` test project. It was presumably failing on Development too (cannot be executed here — `node_modules` is empty and no binaries may be run in this session).
  2. `src/api.ts` uses `Column` (line 67) and `Project` (line 69) types that are **not imported** (imports stop at `ProjectSettings`) → `vue-tsc -b` / `npm run build` **fails type-check** on this branch.
  3. `src/tests/AppNavbar.test.ts` (written in `5628120`) expects Home to be the only rendered link, but `AppNavbar.vue` gained `Settings → /settings` in `1a69253` ("Navigation fixes") without updating the tests → 3 navbar tests ("only links…", "keeps Home…", "hides Projects, Board and Settings") **likely fail**.
  4. `server/routes/projectSettings.test.ts` has `await` statements inside a non-async `beforeEach(() => { … })` — a syntax error; the file cannot compile as-is. (Fix while making it authenticate — it is directly affected by Issue #9.)
  - Tests could **not be executed in this session** (no installed dependencies; command execution restricted). These four items must be confirmed with `npm test` / `npm run type-check` before starting implementation.

---

## PART 11 — ISSUE #9 REQUIREMENT GAP ANALYSIS

| Requirement | Status | Existing implementation | Missing work | Dependencies |
|---|---|---|---|---|
| Authenticated user identification | Missing | None (stateless login; `req.userId` declared but unused middleware) | Session layer or equivalent verified identity; current-user lookup | Teammate auth completion (Part 3) |
| Project listing | Partial | `GET /api/projects` lists **all** projects; no UI | Owner-scoped listing + Projects Page UI | Auth |
| Project creation | Partial | `POST /api/projects` creates project + 4 default columns; no UI | UI form; server-derived `ownerId` | Auth |
| Project ownership | Partial | `owner_id` column exists | Enforced derivation + owner-only permissions | Auth |
| Project-specific Kanban board | Complete (backend) / Partial (frontend) | `GET /:projectId` nested payload; `KanbanBoard` prop-driven; globally rendered demo in `App.vue` | Route/view passing real projectId | Routing |
| Default columns | Complete | Created in POST transaction (To Do/In Progress/In Review/Done) | — | — |
| Project members | Missing | Only team membership exists (unrelated table) | Schema + API + UI; needs team clarification | Team decision |
| Customised fields | Partial | `types`/`icons` schema + migration only (no API/UI) | API + UI; needs clarification | Board team coordination |
| Project persistence | Complete | SQLite + migrations | — | — |
| Project access permissions | Missing | No auth anywhere on project routes | requireAuth-style middleware + ownership checks | Auth |
| Frontend routing | Missing | No `/projects` route | Add route + navbar link + board route | — |
| Testing | Missing for Issue #9 | No Projects Page/permission tests | New server + web tests | Auth test harness (cookies) |

---

## PART 12 — RECOMMENDED IMPLEMENTATION PLAN (proposed, not implemented)

**Stage 0 — Baseline verification.** `npm install`; run `npm test`, `npm run type-check`; confirm the four pre-existing issues in Part 10 (do not fix unrelated ones — except those directly on the Issue #9 path).

**Stage 1 — Complete the team's session system (their design, minimum touch).** Objective: verified identity for routes.
- Reuse: `requireAuth.ts` (exists), `requireTrustedOrigin.ts` (optional), teammate's unmerged `Login`-branch `session.ts`/`sessions` schema as the design reference.
- Create: `server/utils/session.ts` (or equivalent); `server/db/schema/sessions.ts` + barrel export; one new drizzle migration for the sessions table.
- Modify: `server/routes/auth.ts` (create session cookie on login; add logout; add `GET /api/auth/me` returning `req.userId`); `server/index.ts` (cookie parsing — cookie-parser dep or header parse in middleware).
- Tests: restore/adapt the teammate's session + requireAuth tests (currently unloadable); auth login tests must keep passing.
- Risks: plaintext passwords (keep — their tests depend on it); touching teammate architecture (get team sign-off first).

**Stage 2 — Secure project routes.** Modify `server/routes/projects.ts` (Board-team file — minimal diff): apply auth middleware; GET / scoped to `req.userId`; POST derives `ownerId` from `req.userId` (ignore body); owner-only `GET/DELETE /:projectId` (404 for foreign projects). Update `projects.test.ts`, `columns.test.ts`/`issues.test.ts` setup and `projectSettings.test.ts` (fix its syntax error) to authenticate. Add multi-user isolation tests.

**Stage 3 — Frontend auth integration.** Create `src/auth.ts` (ours): `getCurrentUserId(): Promise<string | null>` via `GET /api/auth/me` (401/error → null). Extend `src/api.ts`: `getCurrentUser()`, `logout()`, add `getProjects()`/`createProject({ name })`, attach `status` to request errors, **fix the missing `Column`/`Project` imports**. Tests: `src/tests/auth.test.ts`.

**Stage 4 — Projects Page.** Create `src/views/ProjectsView.vue` + `src/tests/ProjectsView.test.ts`: on mount resolve user (loading → sign-in state with `/login` + `/signUp` links → project grid); create-project form (trimmed title, duplicate-submit guard, empty state); 401 → sign-in state; project cards `RouterLink` → board. Modify `src/router/index.ts` (add `/projects` and `/projects/:projectId` board route with `props: true`) and `AppNavbar.vue` (`Projects` href + logout button when signed in). Update `AppNavbar.test.ts` (already stale — refresh the 3 failing assertions here, ours to update when the link goes live). Consider removing/regating the global `<KanbanBoard projectId="" />` in `App.vue` with Board-team agreement (or leave it — it renders the demo on Home).

**Stage 5 — Members/customised fields (needs team decisions).** Schema + API + UI only after clarifying scope with the team; likely a follow-up to the core FR1 slice.

---

## PART 13 — FILE OWNERSHIP AND CHANGE IMPACT

Ownership evidence from `git log --format="%h %an %s"` per file.

| File path | Current responsibility | Proposed change | Ownership | Conflict risk |
|---|---|---|---|---|
| `server/routes/auth.ts` | Login endpoint (stateless) | Session creation, logout, `/me` | Teammate (Ciaran) | **High** (Sign-in branch active) |
| `server/middleware/requireAuth.ts` (+test) | Dead session middleware | Complete its deps / wire it | Teammate (Ciaran) | **High** |
| `server/db/schema/sessions.ts` (new) | — | Sessions table | Teammate design; file new | Medium |
| `server/db/schema/index.ts` | Barrel | +1 export | Shared | Low |
| `server/index.ts` | Express setup | Cookie parsing | Shared | Medium |
| `drizzle/` migrations | 0000–0004 + orphans | +1 sessions migration | Shared | **High** (migration history conflicts burned us before) |
| `server/routes/projects.ts` + `projects.test.ts` | Project CRUD (open) | Auth + ownership + tests | Board team (Noah) | High |
| `server/routes/columns.ts`, `issues.ts` (+tests) | Board endpoints (open) | Possibly protect | Board team (Noah) | High — only if we protect them |
| `server/routes/projectSettings.test.ts` | Settings test | Fix syntax + authenticate | Settings team (Jack) | Medium |
| `server/test/testApp.ts` | HTTP test harness | Cookie support | Shared | Medium |
| `src/api.ts` | Typed API client | New methods, status on errors, **missing-type fix** | Shared (Ciaran + teams) | High |
| `src/auth.ts` (new) | — | Current-user adapter | **Ours** | Low |
| `src/views/ProjectsView.vue` (new) | — | Projects Page | **Ours** | Low |
| `src/router/index.ts` | Route table | Add 2 routes | Shared (Ciaran) | Medium |
| `src/App.vue` | Global layout + demo board render | Possibly gate board | Shared | Medium |
| `src/components/layout/AppNavbar.vue` | Navigation | Projects href + logout | Ours + Jack | Medium |
| `src/components/KanbanBoard.vue`, `kanbanBoard.ts` | Board UI/composable | **Reuse unchanged** | Board team (Noah) | Low (no change) |
| `src/tests/AppNavbar.test.ts` | Nav tests (stale) | Refresh when link added | Shared (ours originally) | Low |
| `src/tests/ProjectsView.test.ts`, `src/tests/auth.test.ts` (new) | — | New tests | **Ours** | Low |

---

## PART 14 — RISKS AND BLOCKERS

| # | Risk | Priority |
|---|---|---|
| 1 | **No verified identity anywhere** — login is stateless; `requireAuth` is dead code (missing `session.ts`, `sessions` table, cookie parsing); no current-user endpoint. Issue #9's permission requirements cannot be met without completing this. | **Critical blocker** |
| 2 | `requireAuth.test.ts` imports missing modules (`sessions`, `session.ts`) — the whole server test project may fail to load until addressed. | **Critical blocker** (for CI) |
| 3 | `src/api.ts` missing `Column`/`Project` type imports → `type-check`/`build` fail on the current branch. | **Critical blocker** (must fix on the Issue #9 path) |
| 4 | Project endpoints fully open: client-supplied `ownerId`, cross-user read/delete. Must be closed before MR. | High |
| 5 | Migration history is fragile (orphan SQL files, dropped `userSettings`, past merge conflicts on `sg-add-project`). Adding a sessions migration must be done carefully with drizzle-kit. | High |
| 6 | Board-team tests (`columns.test.ts`, `issues.test.ts`) insert data directly and call endpoints unauthenticated — will break if we protect those routes; protect only project routes initially. | High |
| 7 | Teammates' auth architecture boundaries — completing their session system touches their files; needs team sign-off to avoid a rewrite accusation. | High |
| 8 | `projectSettings.test.ts` syntax error (`await` in non-async `beforeEach`) — fails once the file is compiled; directly affected by Issue #9 (project creation needs auth). | Medium |
| 9 | `AppNavbar.test.ts` stale vs navbar (Settings link) — 3 tests likely fail already; will need refresh when adding the Projects link. | Medium |
| 10 | Project members + customised fields have no agreed data model (teams ≠ project members; `types`/`icons` have no API/UI) — DR9 beyond FR1 needs team clarification. | Medium |
| 11 | Plaintext passwords (team's current design) — flag to team; do not silently change (their tests depend on it). | Medium (security note) |
| 12 | Global `<KanbanBoard projectId="" />` in `App.vue` renders demo data on every page; the board route/view interplay needs Board-team coordination. | Low |
| 13 | No logout, no route guards, no global auth state — UX gaps to fill as part of Stage 3. | Low |

---

## PART 15 — AI HANDOVER SUMMARY

### CURRENT CM6311 CODEBASE — AI HANDOVER FOR ISSUE #9

**Tech stack (exact):** Vue 3.5 + Vite 8 + vue-router 5.5 (history mode) + Tailwind CSS 4 (Vite plugin, `@theme` tokens in `src/style.css`; brand orange `#c64a00`); Express 5.3 + better-sqlite3 13 + Drizzle ORM 0.45 (runtime `migrate()` from `drizzle/`); zod 4.6 (teams route only); TypeScript ~6.0.3; Vitest 5 (server: node env; web: happy-dom; 60% coverage thresholds).

**Git state:** branch `sg-add-project-page` = local `development` = `origin/Development` = `6af109e`; clean tree; no merge in progress. Old `sg-add-project` branch (with the entangled temp-user implementation) must not be copied from.

**Auth architecture (as it actually exists):** stateless login — `POST /api/auth/login` (`server/routes/auth.ts`) compares plaintext passwords and returns the public user; `useLogin`/`Login.vue` navigate to `/` on success and **store nothing**; signup via `POST /api/users` (`server/routes/users.ts`, plaintext); no logout, no current-user lookup (`UserSettingsPanel.vue` hardcodes `userIdHere`). `server/middleware/requireAuth.ts` declares `req.userId` but is **dead code** (imports missing `server/utils/session.ts`, reads `req.cookies` with no cookie-parser, mounted nowhere); `requireAuth.test.ts` imports missing `sessions` schema + `session.ts` and cannot load. `requireTrustedOrigin.ts` unused (needs `APP_ORIGIN`). Teams route trusts an `x-user-id` header (do not copy this pattern).

**Database:** 11 tables — `users` (UUID text id, unique email, plaintext password), `projects` (`owner_id` NOT NULL → users cascade), `columns` (`project_id` → projects cascade, `position`), `issues` (`column_id`, `type_id`, `assignee_id`, `position` real), `types` (`project_id`, `colour_hex`, `icon_id`), `icons`, `user_settings`, `project_settings` (FK commented out), `teams`, `team_members` (composite PK, role enum), `posts`. **No sessions table, no project-members table.** Migrations: journal 0000–0004 (project tables in `0003_dear_morph`, board tables in `0004_broken_hobgoblin`); orphan SQL files `0001_youthful_white_queen.sql` and `0003_flaky_stingray.sql` are not in the journal (leave alone). `data/app.db` does not exist yet (created on server start).

**Project APIs (current):** `GET /api/projects` (all projects), `GET /api/projects/:projectId` (project + sorted columns + sorted issues — the board payload), `POST /api/projects` (`{ name, ownerId }`, ownerId trusted from client; creates 4 default columns transactionally), `DELETE /api/projects/:projectId` (anyone). No update endpoint. All anonymous. `GET/PATCH /api/project-settings/:projectId`, `GET/POST/PATCH/DELETE /api/columns*`, `GET/POST/PATCH/DELETE /api/issues*` also anonymous.

**Kanban board:** `src/components/KanbanBoard.vue` (prop `projectId`; loading/error states) + `src/components/kanbanBoard.ts` (`useKanbanBoard()`; fetches `api.getProject` then `api.getIssues` per column; demo defaults when `projectId === ''`). Reusable unchanged. `App.vue` currently renders it globally with `projectId=""` (demo on Home).

**Frontend routing:** `/` (HomeView), `/settings`, `/signUp`, `/login`, `/terms`, `/privacy`. **No `/projects` route, no Projects Page component.** Navbar has a hidden `Projects` entry (no href) and a duplicate `Settings` entry; navbar tests are stale (3 likely-failing assertions) since `1a69253` added the Settings href.

**Reusable UI:** tailwind tokens (`brand #c64a00` etc.), `.card`/`.btn`/`.form-*`/`.issue-card` in `src/assets/css/auth.css`, `AuthLayout.vue` (form shell), `AppNavbar`/`AppFooter`, accessibility conventions (aria-current/aria-invalid/aria-expanded, focus rings, sr-only).

**Issue #9 implementation status on this branch:** nothing Issue #9-specific exists (no page, no auth adapter, no owner-scoped APIs). FR1: **Missing** (no UI; open APIs). DR9: **Partial** (one-project-one-board and default columns work; members and customised fields missing).

**Missing functionality that blocks Issue #9:** verified session identity (critical), current-user lookup, logout, owner-scoped/owner-derived project routes, `/projects` routing + page.

**Necessary new files:** `src/auth.ts`, `src/views/ProjectsView.vue`, `src/tests/ProjectsView.test.ts`, `src/tests/auth.test.ts`, sessions schema + migration files (if team's session design is completed), possibly a board route view.

**Existing files requiring changes:** `server/routes/auth.ts`, `server/routes/projects.ts` (+test), `server/index.ts`, `server/db/schema/index.ts`, `server/test/testApp.ts` (cookies), `src/api.ts` (new methods + fix missing `Column`/`Project` imports), `src/router/index.ts`, `src/components/layout/AppNavbar.vue`, `src/tests/AppNavbar.test.ts`, `server/routes/projectSettings.test.ts` (syntax fix + auth), and — only with team agreement — `server/routes/columns.ts`/`issues.ts` (+tests) if board endpoints get protected.

**Teammate-owned code to preserve:** auth.ts login semantics + tests, requireAuth middleware contract (`SESSION_COOKIE_NAME='session'`, `req.userId`), projects GET `/:projectId` nested board payload, default-columns transaction, KanbanBoard API (`projectId` prop), board tests, users/settings routes and tests, plaintext-password behaviour (flag it, don't change it unilaterally).

**Important blockers:** (1) no verified identity; (2) `requireAuth.test.ts` unloadable; (3) `api.ts` type-check failure; (4) open project endpoints; (5) fragile migration history; (6) stale navbar tests; (7) `projectSettings.test.ts` syntax error.

**Recommended implementation sequence:** baseline test run → complete the team's session system (their design) → secure project routes + tests → frontend `src/auth.ts` adapter + api methods → ProjectsView + routing + navbar → members/customised fields only after team clarification.
