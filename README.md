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
npm install-scripts approve better-sqlite3 esbuild
npm rebuild

# 4. Start the app
npm run dev
```

Open **http://localhost:5173**.

You don't need to create the database yourself. When the server starts, it creates `data/app.db` and builds the tables from the migrations in `drizzle/`.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API and the frontend together |
| `npm run dev:web` | Starts the frontend only (Vite, port 5173) |
| `npm run dev:api` | Starts the API only (port 3001, restarts when files change) |
| `npm run db:generate` | Creates a new migration from changes to the schema |
| `npm run db:studio` | Opens Drizzle Studio, a browser view of the database |
| `npm run build` | Type-checks and builds the frontend into `dist/` |
| `npm run preview` | Serves the built frontend |

> `npm run db:push` also exists, but **don't use it**. It changes the database directly without creating a migration, so your database stops matching everyone else's.

---

## Project structure

```
├── server/
│   ├── index.ts            # Express app setup, error handling
│   ├── routes/
│   │   ├── index.ts        # Mounts every router under /api
│   │   ├── users.ts        # /api/users
│   │   └── posts.ts        # /api/posts
│   └── db/
│       ├── index.ts        # Database connection + runs migrations on startup
│       └── schema/
│           ├── index.ts    # Re-exports every model
│           ├── users.ts    # users table + types
│           ├── posts.ts    # posts table + types
│           └── relations.ts
├── drizzle/                # Generated SQL migrations (commit these)
├── data/                   # Local SQLite database (not committed)
├── src/
│   ├── api.ts              # Typed calls to the API
│   ├── App.vue
│   ├── main.ts
│   └── style.css           # Tailwind import + theme
├── drizzle.config.ts
└── vite.config.ts          # Vue + Tailwind plugins, /api proxy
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

---

## Troubleshooting

**`Could not locate the bindings file` / `better-sqlite3` errors**
The native module wasn't built. Run:
```bash
npm install-scripts approve better-sqlite3
npm rebuild better-sqlite3
```
If it still fails, check you're on Node 22 or 24 LTS. On Windows, other versions may need Visual Studio Build Tools to compile it.

**`EBADENGINE Unsupported engine` warnings**
Your Node version is too old. Upgrade to Node 22 or 24 LTS, then reinstall (see Requirements).

**`Cannot open database because the directory does not exist`**
The `data/` folder is missing. Create it (`mkdir data`) or pull the latest code, which includes `data/.gitkeep`.

**Tables are missing or out of date**
Stop the server, delete `data/app.db*`, and start it again. The tables will be rebuilt from the migrations. This deletes your local data.

**Port already in use**
Something is already running on 3001 or 5173. Close the other terminal, or change `PORT` in `server/index.ts` and the proxy target in `vite.config.ts`.