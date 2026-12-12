This is based of a kanban board team project

# The Board



[![pipeline status](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/badges/main/pipeline.svg)](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/pipelines)
[![coverage report](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/badges/main/coverage.svg)](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/pipelines)
[![latest release](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/badges/release.svg)](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/releases)

The Board is a Kanban project-management tool for small teams. Users create teams, invite members, and track work as issues that move across columns on a shared board.

**Current version:** v1.0.0 · [Releases](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/releases)

## Quick links

| What                                                        | Where                                                                                                       |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Contributing guide (adding code, code quality, CI, testing) | [Contributing guide](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/wikis/Coding-Standards)           |
| Requirements                                                | [Issue board](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/boards#/)                                |
| Wiki (onboarding, architecture, design decisions)           | [Project Wiki](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/wikis/pages)                            |
| Architecture diagrams (C4)                                  | [Wiki: Architecture](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/wikis/Project-Board-Architecture) |
| How we work (branching, commits, reviews)                   | [Contributing guide](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/wikis/Coding-Standards)           |

---

## Features

- **Accounts:** sign up, log in, and manage your own user settings
- **Teams:** create teams and invite members
- **Projects:** create projects, add teams and members, and give each member a role
- **Kanban board:** issues move between columns by drag-and-drop or the keyboard
- **Issues:** details, assignees, and blocker links between issues
- **Project tools:** a project health overview, anchor links (Presentation, Demo, Report, Documentation) and project settings

---

## Tech stack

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
git clone https://git.cardiff.ac.uk/c24067465/group_2_cm6311.git
cd group_2_cm6311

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

---

## Contributing

Branching, commit rules, code quality checks, CI and testing are covered in the [Contributing guide](https://git.cardiff.ac.uk/c24067465/group_2_cm6311/-/wikis/Coding-Standards). Run `npm run check` before you push.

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
