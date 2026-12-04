# Vue + Vite + SQLite App

A full-stack TypeScript app:

- **Frontend:** Vue 3 + Vite + Tailwind CSS
- **Backend:** Express API
- **Database:** Local SQLite file, managed with Drizzle ORM

In development, Vite runs the frontend on **http://localhost:5173** and the Express API runs on **http://localhost:3001**. Vite forwards any request to `/api` on to the API, so the frontend just calls `/api/...`.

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
git clone <repo-url>
cd <repo-folder>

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

---

## Scripts

| Command                 | What it does                                                             |
| ----------------------- | ------------------------------------------------------------------------ |
| `npm run dev`           | Starts the API and the frontend together                                 |
| `npm run dev:web`       | Starts the frontend only (Vite, port 5173)                               |
| `npm run dev:api`       | Starts the API only (port 3001, restarts when files change)              |
| `npm run db:generate`   | Creates a new migration from changes to the schema                       |
| `npm run db:studio`     | Opens Drizzle Studio, a browser view of the database                     |
| `npm run build`         | Type-checks and builds the frontend into `dist/`                         |
| `npm run preview`       | Serves the built frontend                                                |
| `npm test`              | Runs every test once (use this before you push)                          |
| `npm run test:watch`    | Re-runs tests when you save a file                                       |
| `npm run test:coverage` | Runs the tests and shows which lines they cover (report in `coverage/`)  |
| `npm run lint`          | Checks the code for bugs and bad practices (ESLint)                      |
| `npm run lint:fix`      | Same, and automatically fixes what it can                                |
| `npm run format`        | Reformats all files with Prettier                                        |
| `npm run format:check`  | Checks formatting without changing files                                 |
| `npm run type-check`    | Checks TypeScript types without building                                 |
| `npm run check`         | **Everything the CI runs**: lint, formatting, types, tests, 60% coverage |

> `npm run db:push` also exists, but **don't use it**. It changes the database directly without creating a migration, so your database stops matching everyone else's.

---

## Project structure

```
├── server/
│   ├── index.ts            # Express app setup, error handling
│   ├── routes/
│   │   ├── index.ts        # Mounts every router under /api
│   │   ├── users.ts        # /api/users
│   │   ├── users.test.ts   # Tests for /api/users
│   │   ├── posts.ts        # /api/posts
│   │   └── posts.test.ts   # Tests for /api/posts
│   ├── db/
│   │   ├── index.ts        # Database connection + runs migrations on startup
│   │   ├── schema.test.ts  # Tests for the tables, defaults, constraints, relations
│   │   └── schema/
│   │       ├── index.ts    # Re-exports every model
│   │       ├── users.ts    # users table + types
│   │       ├── posts.ts    # posts table + types
│   │       └── relations.ts
│   └── test/               # Test helpers only (in-memory database, test server)
├── drizzle/                # Generated SQL migrations (commit these)
├── data/                   # Local SQLite database (not committed)
├── src/
│   ├── api.ts              # Typed calls to the API
│   ├── api.test.ts         # Tests for api.ts
│   ├── App.vue
│   ├── App.test.ts         # Tests for the page
│   ├── main.ts
│   └── style.css           # Tailwind import + theme
├── drizzle.config.ts
├── vite.config.ts          # Vue + Tailwind plugins, /api proxy
├── vitest.config.ts        # Test setup + the 60% coverage rule
├── eslint.config.js        # Code quality rules (our "checkstyle")
├── .prettierrc.json        # Formatting rules
└── .gitlab-ci.yml          # Runs the checks on every merge request
```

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
4. Add tests: `server/routes/<name>.test.ts` for the route and a few cases in `src/api.test.ts` for the new functions (see [Testing](#testing)).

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

### Automatic checks on every merge request

`.gitlab-ci.yml` runs lint, formatting, type-check, and the tests with the coverage rule on every merge request. To make this a real gate, tick **Pipelines must succeed** in the GitLab project under Settings > Merge requests. Then nobody can merge code that fails a check.

You can run exactly the same checks locally:

```bash
npm run check
```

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

This prints a table of how much of each file the tests run. **It fails if statements, branches, functions or lines drop below 60% overall**, and so does the CI pipeline. Open `coverage/index.html` in a browser to see exactly which lines are not covered. We are currently at about 94%.

New code should come with tests so the number doesn't slide down. `server/index.ts` and `src/main.ts` are left out of the numbers because they only start the app.

### What is tested

| Area       | File                                           | What it checks                                                                                                                                                                       |
| ---------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| API routes | `server/routes/users.test.ts`, `posts.test.ts` | Each endpoint's success response, status codes (201, 204, 400, 404, 409), validation errors, saved data, and that deleting a user deletes their posts                                |
| Database   | `server/db/schema.test.ts`                     | Default values, unique email, foreign key, cascade delete, relations. Tables are built from the real migrations in `drizzle/`, so a schema change **without** a migration fails here |
| API client | `src/api.test.ts`                              | Each function sends the right URL, method and body, and handles errors and empty (204) responses                                                                                     |
| Page       | `src/App.test.ts`                              | Lists users and posts, add/delete/publish actions call the API with the right values, forms clear, errors are shown                                                                  |

### How it works

- **Backend tests use an in-memory database**, never `data/app.db`, so they can't touch your local data and every test starts empty. The helpers are in `server/test/`.
- **Route tests call the real routes over HTTP** on a random free port (`server/test/testApp.ts`), with the real database code, only pointed at the in-memory file.
- **Frontend tests replace `api.ts` with fakes**, so they test the page on its own without a server.
- `vitest.config.ts` defines two projects, `server` (runs in Node) and `web` (runs in a fake browser, happy-dom). Test files are picked up by name: `*.test.ts` under `server/` or `src/`.

### Writing a new test

Put it next to the file it tests and name it `<file>.test.ts`. For a new route, copy the top of `server/routes/users.test.ts`. The first lines (the `vi.mock(...)` line plus `beforeAll`/`afterAll`/`beforeEach`) are what swap in the test database and reset it between tests.

```ts
it('returns 400 when the title is missing', async () => {
  const res = await api.post('/api/posts', { authorId: 1 })
  expect(res.status).toBe(400)
})
```

### Known gaps

- `it.todo(...)` entries are behaviours we know are wrong. They show up as "todo" in the test output until fixed. Right now: creating a post for a user that doesn't exist, or sending PATCH without `published`, returns a 500 error instead of a 400/404.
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
