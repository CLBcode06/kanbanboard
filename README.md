# The Board

<!-- TODO: replace REPO_PATH with your Cardiff GitLab path, e.g. c1234567/kanban-board -->

[![pipeline status](https://git.cardiff.ac.uk/REPO_PATH/badges/main/pipeline.svg)](https://git.cardiff.ac.uk/REPO_PATH/-/pipelines)
[![coverage report](https://git.cardiff.ac.uk/REPO_PATH/badges/main/coverage.svg)](https://git.cardiff.ac.uk/REPO_PATH/-/pipelines)
[![latest release](https://git.cardiff.ac.uk/REPO_PATH/-/badges/release.svg)](https://git.cardiff.ac.uk/REPO_PATH/-/releases)

The Board is a Kanban project-management tool for small teams. Users create teams, invite members, and track work as issues that move across columns on a shared board.

**Current version:** TODO-v1.0.0 · [Releases](https://git.cardiff.ac.uk/REPO_PATH/-/releases) · [Changelog](CHANGELOG.md)

## Quick links

| What                                              | Where                                                                                                       |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Requirements                                      | [Issue board](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/boards#/)                                |
| Wiki (onboarding, architecture, design decisions) | [Project Wiki](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/wikis/pages)                            |
| Architecture diagrams (C4)                        | [Wiki: Architecture](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/wikis/Project-Board-Architecture) |
| How we work (branching, commits, reviews)         | [Wiki: Git workflow](https://git.cardiff.ac.uk/REPO_PATH/-/wikis/Git-workflow)                              |

---

## Tech stack

A full-stack TypeScript app:

- **Frontend:** Vue 3 + Vite + Tailwind CSS
- **Backend:** Express API
- **Database:** Local SQLite file, managed with Drizzle ORM

In development, Vite runs the frontend on **http://localhost:5173** and the Express API runs on **http://localhost:3001**. Vite forwards any request to `/api` on to the API, so the frontend just calls `/api/...`.

### Why we chose each tool

<!-- TODO: these are draft reasons. Replace them with your group's real reasons. The full comparison with alternatives is in the Wiki. -->

| Tool                       | Docs                                                                                                               | Why we use it                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| TypeScript                 | [typescriptlang.org/docs](https://www.typescriptlang.org/docs/)                                                    | One language and shared types across frontend and backend; catches errors at compile time.                     |
| Vue 3                      | [vuejs.org/guide](https://vuejs.org/guide/introduction.html)                                                       | Component-based UI with a gentle learning curve; the Composition API keeps page logic in testable composables. |
| Vue Router                 | [router.vuejs.org](https://router.vuejs.org/)                                                                      | Official router for Vue; one view per route.                                                                   |
| Vite                       | [vite.dev/guide](https://vite.dev/guide/)                                                                          | Fast dev server and builds; built-in proxy lets the frontend call `/api` without CORS setup.                   |
| Tailwind CSS               | [tailwindcss.com/docs](https://tailwindcss.com/docs)                                                               | Consistent styling without writing much custom CSS.                                                            |
| Express                    | [expressjs.com](https://expressjs.com/)                                                                            | Minimal, widely used Node web framework with a large middleware ecosystem.                                     |
| SQLite (better-sqlite3)    | [sqlite.org/docs](https://www.sqlite.org/docs.html) · [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) | Zero-setup file database, so every developer and marker can run the app with no database server.               |
| Drizzle ORM                | [orm.drizzle.team/docs](https://orm.drizzle.team/docs/overview)                                                    | Type-safe queries and versioned SQL migrations that keep everyone's database in step.                          |
| Vitest                     | [vitest.dev](https://vitest.dev/)                                                                                  | Test runner that shares Vite's config and works for both Node and browser-like tests.                          |
| Vue Test Utils + happy-dom | [test-utils.vuejs.org](https://test-utils.vuejs.org/) · [happy-dom](https://github.com/capricorn86/happy-dom)      | Test Vue components without a real browser.                                                                    |
| ESLint                     | [eslint.org/docs](https://eslint.org/docs/latest/)                                                                 | Catches bugs and enforces team rules.                                                                          |
| Prettier                   | [prettier.io/docs](https://prettier.io/docs/)                                                                      | One code format for everyone, so diffs only show real changes.                                                 |
| GitLab CI                  | [docs.gitlab.com/ci](https://docs.gitlab.com/ci/)                                                                  | Runs every check automatically on each merge request.                                                          |

---

## Requirements

- **Node.js 22 or 24 (LTS)**. Vite 8 needs at least 20.19 or 22.12. Check with `node -v`.
- **npm** (comes with Node)
- **Git**

> If you change your Node version after installing, delete `node_modules` and run `npm install` again. `better-sqlite3` is built for one specific Node version.

---

## First-time setup

```bash
# 1. Clone the repo and move into it
git clone https://git.cardiff.ac.uk/c24067465/group_2_cm6311.git
cd group-2-cm6311

# 2. Install packages
npm install

# 3. Allow the packages that need install scripts, then run those scripts
npm install-scripts approve esbuild
npm rebuild

# 4. Start the app
npm run dev
```

Open **http://localhost:5173**.

You don't need to create the database yourself. When the server starts, it creates `data/app.db` and builds the tables from the migrations in `drizzle/`.

### Trying the app

The database starts empty. Click **Sign up** to create an account, then create a team and a project.

---

## Scripts

| Command                 | What it does                                                            |
| ----------------------- | ----------------------------------------------------------------------- |
| `npm run dev`           | Starts the API and the frontend together                                |
| `npm run dev:web`       | Starts the frontend only (Vite, port 5173)                              |
| `npm run dev:api`       | Starts the API only (port 3001, restarts when files change)             |
| `npm run db:generate`   | Creates a new migration from changes to the schema                      |
| `npm run db:studio`     | Opens Drizzle Studio, a browser view of the database                    |
| `npm run build`         | Type-checks and builds the frontend into `dist/`                        |
| `npm run preview`       | Serves the built frontend                                               |
| `npm test`              | Runs every test once (use this before you push)                         |
| `npm run test:watch`    | Re-runs tests when you save a file                                      |
| `npm run test:coverage` | Runs the tests and shows which lines they cover (report in `coverage/`) |
| `npm run lint`          | Checks the code for bugs and bad practices (ESLint)                     |
| `npm run lint:fix`      | Same, and automatically fixes what it can                               |
| `npm run format`        | Reformats all files with Prettier                                       |
| `npm run format:check`  | Checks formatting without changing files                                |
| `npm run type-check`    | Checks TypeScript types without building                                |
| `npm run check`         | **Every check**: lint, formatting, types, tests, 60% coverage           |

> `npm run db:push` also exists, but **don't use it**. It changes the database directly without creating a migration, so your database stops matching everyone else's.

---

## Project structure

The app has two halves: `server/` is the Express API and database, and `src/` is the Vue frontend. Both are TypeScript.

```
├── server/                 # Backend (Express API + database)
│   ├── index.ts            # Starts the app: middleware, error handling, listen
│   ├── routes/             # One file per API resource, mounted in routes/index.ts
│   ├── services/           # Business logic shared between routes
│   ├── middleware/         # Express middleware (e.g. requireAuth)
│   ├── utils/              # Small helpers (e.g. session tokens)
│   ├── db/
│   │   ├── index.ts        # Database connection, runs migrations on startup
│   │   └── schema/         # One file per table, all re-exported from schema/index.ts
│   └── test/               # Test helpers (in-memory DB, test server) + service tests
├── src/                    # Frontend (Vue 3)
│   ├── main.ts / App.vue   # Entry point and root component
│   ├── api.ts              # Every call to the backend goes through here
│   ├── router/             # Page routes (vue-router)
│   ├── views/              # Full pages, one per route
│   ├── components/         # Reusable pieces used inside pages
│   │   └── layout/         # Navbar, footer, page wrappers
│   ├── stores/             # Shared state (e.g. the logged-in user)
│   ├── types/              # Frontend-only TypeScript types
│   ├── data/               # Static content (e.g. privacy policy text)
│   ├── assets/css/         # Page-specific CSS
│   ├── style.css           # Tailwind import + global theme
│   └── tests/              # Frontend tests
├── drizzle/                # Generated SQL migrations (commit these, never edit them)
├── data/                   # Local SQLite database (not committed)
├── .gitlab-ci.yml          # CI pipeline: runs every check on each merge request
└── *.config.ts / .js       # Vite, Vitest, Drizzle, ESLint config
```

### Where new files go

| You are adding…                              | Put it in                                                      |
| -------------------------------------------- | -------------------------------------------------------------- |
| A new database table                         | `server/db/schema/<name>.ts`, export it from `schema/index.ts` |
| A new API endpoint                           | `server/routes/<name>.ts`, mount it in `routes/index.ts`       |
| Logic used by more than one route            | `server/services/<name>.ts`                                    |
| Express middleware                           | `server/middleware/<name>.ts`                                  |
| A new page                                   | `src/views/<Name>View.vue`, add it to `src/router/index.ts`    |
| A reusable piece of UI                       | `src/components/<Name>.vue`                                    |
| Logic for a page or component (a composable) | A `.ts` file next to it, e.g. `views/useLogin.ts`              |
| State shared across pages                    | `src/stores/<name>.ts`                                         |
| Backend tests                                | Next to the file: `<file>.test.ts`                             |
| Frontend tests                               | `src/tests/<Name>.test.ts`                                     |

---

## Changing the database

1. Edit or add a model in `server/db/schema/`. For a new model, also export it from `schema/index.ts`.
2. Generate a migration:
   ```bash
   npm run db:generate
   ```
3. Restart the server. It applies any migrations it hasn't run yet.
4. **Commit the new files in `drizzle/`** together with your schema change.

Rules for working as a group:

- Never edit a migration file after you've pushed it. Make a new one instead.
- If you and a teammate both generated a migration on different branches, delete yours, pull theirs, and run `npm run db:generate` again.

---

## Adding an API route

1. Create `server/routes/<name>.ts` exporting a `Router`.
2. Mount it in `server/routes/index.ts`:
   ```ts
   apiRouter.use('/<name>', <name>Router)
   ```
3. Add matching functions to `src/api.ts`.
4. Add tests: `server/routes/<name>.test.ts` for the route and a few cases in `src/tests/api.test.ts` for the new functions (see [Testing](#testing)).

---

## Contributing

The full rules are in the [Wiki: Git workflow](https://git.cardiff.ac.uk/REPO_PATH/-/wikis/Git-workflow). In short:

- `main` is protected. Every change goes through a merge request.
- Branch from `main` using the issue number: `feature/42-short-name`, `fix/57-short-name`, `docs/61-short-name`.
- Write commit messages in [Conventional Commits](https://www.conventionalcommits.org/) form, e.g. `feat(issues): add drag-and-drop between columns`, `fix(auth): reject expired session tokens`.
- Link the issue in the merge request, fill in the template, and get at least one approval from a teammate.
- A merge request can only merge when the pipeline passes.
- Releases use [Semantic Versioning](https://semver.org/) and are tagged at the end of each sprint.

---

## Code quality

Three tools check the code. Together they work like Checkstyle does in Java.

| Tool                                                 | Checks                                                      | Command                |
| ---------------------------------------------------- | ----------------------------------------------------------- | ---------------------- |
| [ESLint](https://eslint.org) (`eslint.config.js`)    | Bugs and bad practices (see below)                          | `npm run lint`         |
| [Prettier](https://prettier.io) (`.prettierrc.json`) | Formatting: indentation, quotes, line length, no semicolons | `npm run format:check` |
| `vue-tsc`                                            | TypeScript types, including inside `.vue` templates         | `npm run type-check`   |

**Main rules ESLint enforces**

- `===` instead of `==`, and `const`/`let` instead of `var`
- No `any` type (use a real type or `unknown`)
- No unused variables or imports (prefix an unused parameter with `_` to allow it)
- Every promise must be `await`ed, or marked `void` if you really don't want to wait
- `import type { ... }` when importing only types
- Vue: component names must be more than one word, `<script lang="ts">` on every component
- `console.log` is a warning in the frontend (`console.warn` and `console.error` are fine). The backend may use it.
- Functions with too many branches (complexity over 12) produce a warning

Warnings count as failures too (`--max-warnings 0`), so fix them rather than ignoring them.

**Day to day**

- Run `npm run lint:fix` and `npm run format` before you commit. They fix most things automatically.
- Install the **ESLint** and **Prettier** extensions in VS Code (or turn on ESLint and Prettier in WebStorm/IntelliJ) to see problems as you type.
- If a rule is wrong for one specific line, disable it just for that line with a comment that says why, for example `// eslint-disable-next-line @typescript-eslint/no-explicit-any -- third-party type is wrong`. Don't turn rules off globally without agreeing it with the group.

### Before you push

Run every check in one go:

```bash
npm run check
```

---

## Continuous integration

GitLab CI ([`.gitlab-ci.yml`](.gitlab-ci.yml)) runs on every merge request and every push to `main`:

| Stage   | What it runs                                                              |
| ------- | ------------------------------------------------------------------------- |
| `check` | `npm ci`, then `npm run check` (lint, formatting, types, tests, coverage) |
| `build` | `npm run build`, saving `dist/` as a downloadable artifact                |

A merge request cannot merge until the pipeline passes. The coverage percentage is shown on each merge request and in the badge at the top of this file.

**Delivery (CD).** The app is not deployed to a server, because it is assessed by running it locally. Instead, each tagged release produces a built `dist/` artifact and release notes on the [Releases page](https://git.cardiff.ac.uk/REPO_PATH/-/releases). How we would extend this to full deployment is described in the [Wiki: CI/CD](https://git.cardiff.ac.uk/REPO_PATH/-/wikis/CI-CD).

---

## Testing

We use [Vitest](https://vitest.dev). Run everything with:

```bash
npm test
```

All tests must pass before you push. They take a few seconds and don't need the dev server running.

### Coverage (minimum 60%)

```bash
npm run test:coverage
```

This prints a table of how much of each file the tests run. **It fails if statements, branches, functions or lines drop below 60% overall**. Open `coverage/index.html` in a browser to see exactly which lines are not covered.

New code should come with tests so the number doesn't slide down. `server/index.ts` and `src/main.ts` are left out of the numbers because they only start the app.

### What is tested

| Area       | Where                                       | What it checks                                                                                                                                                             |
| ---------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API routes | `server/routes/*.test.ts`                   | Each endpoint's responses, status codes, validation errors and saved data (users, auth, teams, projects, columns, issues, settings, anchor links)                          |
| Services   | `server/test/services/*.test.ts`            | Business logic for teams, team members and anchor links                                                                                                                    |
| Middleware | `server/middleware/*.test.ts`               | `requireAuth` and `requireTrustedOrigin`                                                                                                                                   |
| Database   | `server/db/*.test.ts`                       | Table defaults and constraints for users and user settings. Tables are built from the real migrations in `drizzle/`, so a schema change **without** a migration fails here |
| API client | `src/tests/api.test.ts`, `teamsApi.test.ts` | Each function sends the right URL, method and body, and handles errors                                                                                                     |
| Components | `src/tests/*.test.ts`                       | Navbar, footer, Kanban board, anchor links                                                                                                                                 |

Manual test cases for things that are hard to automate are in the [Wiki: Manual test plan](https://git.cardiff.ac.uk/REPO_PATH/-/wikis/Manual-test-plan).

### How it works

- **Backend tests use an in-memory database**, never `data/app.db`, so they can't touch your local data and every test starts empty. The helpers are in `server/test/`.
- **Route tests call the real routes over HTTP** on a random free port (`server/test/testApp.ts`), with the real database code, only pointed at the in-memory file.
- **Frontend tests replace `api.ts` with fakes**, so they test the page on its own without a server.
- `vitest.config.ts` defines two projects, `server` (runs in Node) and `web` (runs in a fake browser, happy-dom). Test files are picked up by name: `*.test.ts` under `server/` or `src/`.

### Writing a new test

Backend tests go next to the file they test and are named `<file>.test.ts`. Frontend tests go in `src/tests/`. For a new route, copy the top of `server/routes/users.test.ts`. The first lines (the `vi.mock(...)` line plus `beforeAll`/`afterAll`/`beforeEach`) are what swap in the test database and reset it between tests.

```ts
it('returns 400 when the email is missing', async () => {
  const res = await api.post('/api/users', {
    firstName: 'Ada',
    lastName: 'Lovelace',
    password: 'pw',
  })
  expect(res.status).toBe(400)
})
```

### Known gaps

- `server/index.ts` (the 404 and 500 handlers) isn't tested because it starts the server as soon as it's imported. Moving the `express()` setup into its own file (e.g. `server/app.ts`) and only calling `listen` in `index.ts` would make it testable.
- There are no browser-level (end-to-end) tests yet.

---

## Troubleshooting

**`Could not locate the bindings file` / `better-sqlite3` errors**
better-sqlite3 ships prebuilt binaries, so it normally needs no build step. Don't approve it in `allowScripts` — approving makes npm run `node-gyp rebuild`, which fails on machines without a C++ compiler.

Only if you're on an unsupported platform, install Visual Studio Build Tools with the "Desktop development with C++" workload (Windows), then compile from source:

```bash
npm install-scripts approve better-sqlite3
npm rebuild better-sqlite3
```

**`EBADENGINE Unsupported engine` warnings**
Your Node version is too old. Upgrade to Node 22 or 24 LTS, then reinstall (see Requirements).

**`Cannot open database because the directory does not exist`**
The `data/` folder is missing. Create it (`mkdir data`) or pull the latest code, which includes `data/.gitkeep`.

**Tables are missing or out of date**
Stop the server, delete `data/app.db*`, and start it again. The tables will be rebuilt from the migrations. This deletes your local data.

**Port already in use**
Something is already running on 3001 or 5173. Close the other terminal, or change `PORT` in `server/index.ts` and the proxy target in `vite.config.ts`.

---

## Team

| Name                      | Role         |
| ------------------------- | ------------ |
| Cameron McCreadie Chaplin | Scrum Master |
| Noah Williams             | Scrum Master |
| Sen Guan                  | Developer    |
| Jack Taylor               | Developer    |
| Ciaran Bagley             | Developer    |
