# Project Roles Implementation Report — Team Membership and Role-Based Permissions

## 1. Executive summary

The previously deferred Projects Page features are now implemented:

- **Project membership** with four project-specific roles (Admin, Project Manager, Senior Developer, Developer) via two new tables (`project_teams`, `project_members`) and a Drizzle migration.
- **Team selection in the Create Project modal** — real teams from the backend, live member list with per-member role dropdowns, the creator locked as the single Admin, and one transactional save.
- **Snapshot-based team membership** — adding a team copies its *current* members once; later team changes never propagate automatically.
- **Individual invitations** by email (reusing the Teams Page candidate pattern) for Admin/Project Manager.
- **Member management for existing projects** (role changes, removals, team add/remove) via a Members dialog with pending-changes/save semantics.
- **Role labels and permission-aware actions on the Projects Page** (only the Admin sees Delete; Admin+PM see Rename/Members).
- **Backend permission enforcement** across project, column and issue endpoints — the permission matrix is implemented server-side and never trusts the client; Developers can only move issues (columnId/position), and the PATCH endpoint rejects any other field for them.
- **Kanban board permissions** — create buttons hidden without `create_issues`, the issue modal disables/locks fields per role and the Developer submit payload contains only the movement fields.

Status: **implemented and verified** — migration generated and applied, 470/470 tests pass, all coverage metrics well above 60%, lint/type-check clean for every file created or modified by this task (the only remaining lint/type errors are pre-existing in teammates' files).

## 2. Findings from the existing Teams implementation

- Teams already have the **same four role values** (`developer`, `senior_developer`, `project_manager`, `admin`) defined in [server/db/schema/teamMembers.ts](server/db/schema/teamMembers.ts) with a `(teamId, userId)` composite primary key — the new project tables reuse this role enum and uniqueness pattern.
- The Teams API ([server/routes/teams.ts](server/routes/teams.ts)) is zod-validated, session-authenticated (Bearer token), and follows a services pattern ([server/services/teams.ts](server/services/teams.ts), [server/services/teamMembers.ts](server/services/teamMembers.ts)) with permission helpers (`CAN_MANAGE_MEMBERS`, `canManageTeam`). The new `projectMembers.ts`/`projectPermissions.ts` services follow the same pattern.
- The Teams Page UI ([src/views/TeamView.vue](src/views/TeamView.vue)) defines `ROLE_LABELS` + `ROLE_PILL_CLASSES`, an email-based candidate lookup, role dropdowns excluding Admin for non-admins, and an owner row that cannot be removed. The Projects Page reuses these label/pill definitions and the email-candidate flow.
- The Teams implementation has **no team role-change endpoint** (only add/remove), so team-role changes are out of scope here; independence between team and project roles is still enforced and tested by updating the team row directly in tests.

## 3. Previously deferred Projects Page features now implemented

1. Adding existing teams to projects (create + manage).
2. Explicit project membership records.
3. Individual member invitations (by email).
4. Project-specific role assignment (four roles).
5. Role-based permissions on the backend and frontend.
6. Shared project access (owned + membership projects in the listing).
7. Single-Admin ownership protection.

## 4. Existing functionality reused

- `ROLE` / `ROLE_VALUES` role enum and the composite-primary-key membership pattern from `team_members`.
- Teams candidate lookup (`findCandidateByEmail`) shape for project invitations.
- `requireSession` middleware for all project routes (same as Issue #9).
- The existing create/rename/delete dialogs, `anchorLinks`, default columns/types creation, and `authedTestApp`/`testDb` test fixtures.
- `ROLE_LABELS`/`ROLE_PILL_CLASSES` styling from the Teams pages.

## 5. Database schema and migration changes

New tables (both cascade-deleted with the project; neither cascades into users/teams):

- `server/db/schema/projectTeams.ts` — `project_teams(projectId, teamId, addedAt)`, PK `(projectId, teamId)`. Records the association only; **never** used for authorisation.
- `server/db/schema/projectMembers.ts` — `project_members(projectId, userId, role, addedAt)`, PK `(projectId, userId)` (duplicate-proof), `role` enum reusing `ROLE_VALUES`, plus `PROJECT_ASSIGNABLE_ROLES` (PM/Senior/Developer — **Admin excluded by design**: the owner IS the Admin, derived from `projects.ownerId`).

Relations and barrel exports updated in [server/db/schema/relations.ts](server/db/schema/relations.ts) and [server/db/schema/index.ts](server/db/schema/index.ts); new shared types `ProjectMemberDetails`, `ProjectWithRole`, `ProjectTeamDetails`.

Single-Admin invariant: enforced structurally — `project_members.role` can never be `admin` through the API (zod rejects it), the owner is never stored as a member row by the create/invite paths, and `getProjectRole` derives `admin` solely from `ownerId`.

**Migration: generated and applied.** `npm run db:generate` produced [drizzle/0008_blushing_hitman.sql](drizzle/0008_blushing_hitman.sql) (`CREATE TABLE project_teams` / `CREATE TABLE project_members` + snapshot + journal entry). The migration is additive (no data is modified or removed); existing projects keep their ownerId, and owners automatically resolve to the Admin role with zero data migration. Verified twice: the in-memory test database applies all migrations on every run, and the real API boots cleanly against `data/app.db` (server started, `GET /api/users` returned 200, no migration errors). Note: fixing a latent circular import ([types.ts](server/db/schema/types.ts) importing the schema barrel) was required for `drizzle-kit generate` to run — see §14.

## 6. Backend API changes

`server/routes/projects.ts` (extended, existing endpoints kept):

| Endpoint | Behaviour |
|---|---|
| `GET /api/projects` | Owned + membership projects, each with the acting user's `role`; deduplicated |
| `POST /api/projects` | `{ name, teamId?, members? }`; creates project + columns + types + anchor links + team association + snapshot memberships in **one transaction**; creator must be a member of the selected team; role overrides only for current team members (409 if the team changed); response includes `role: 'admin'` and added members |
| `GET /api/projects/:projectId` | Members only (any role); 404 for everyone else; includes nested board data (now with issue assignees) and the acting user's `role` |
| `PATCH /api/projects/:projectId` | Admin/PM (edit project details) |
| `DELETE /api/projects/:projectId` | Admin (owner) only; non-members get 404 |
| `GET /api/projects/:projectId/members` | Any member; owner first with `isOwner` + locked Admin role |
| `GET /api/projects/:projectId/candidates?email=` | Admin/PM; email-based user lookup |
| `POST /api/projects/:projectId/members` | Admin/PM; individual invitation `{ userId, role }` (assignable roles only); 409 on duplicates |
| `PATCH /api/projects/:projectId/members/:userId` | Admin/PM; role changes; owner untouchable (403); Admin role rejected (400) |
| `DELETE /api/projects/:projectId/members/:userId` | Admin/PM; owner cannot be removed (403) |
| `GET /api/projects/:projectId/teams` | Any member |
| `POST /api/projects/:projectId/teams` | Admin/PM + actor must be a team member; snapshot-adds the team's current members (existing members keep roles) |
| `DELETE /api/projects/:projectId/teams/:teamId` | Admin/PM; removes the association only — memberships are preserved (see §14) |
| `GET /api/projects/:projectId/permissions` | `{ role, permissions }` for the acting user |

`server/routes/issues.ts` (permission enforcement added):

- `GET /api/issues/:columnId` — project members only (404 otherwise).
- `POST /api/issues` — `create_issues` (Admin/PM); assignee must be a project member (400 otherwise).
- `PATCH /api/issues/:issueId` — Developers may send **only `columnId`/`position`** (any other field → 403); assignee changes require `assign_issues`; other edits require `edit_issues`; destination column must belong to the same project (400); assignees must be project members (400).
- `DELETE /api/issues/:issueId` — `delete_issues` (Admin/PM/Senior).

`server/routes/columns.ts` — GET requires project membership; create/rename/delete columns restricted to Admin/PM (column management is not in the matrix; treated as board-structure management, documented as an assumption in §14).

New services:

- `server/services/projectPermissions.ts` — pure (no DB) permission matrix: `PROJECT_PERMISSIONS`, `PERMISSIONS_BY_ROLE`, `can(role, permission)`, `permissionsFor(role)`. Imported by both backend routes (enforcement) and frontend components (visibility only).
- `server/services/projectMembers.ts` — `getProjectRole` (owner ⇒ admin), `getProjectWithRole`, `listProjectsForUser`, `getProjectMembers`, `getProjectTeams`, `addTeamToProject` (snapshot, `onConflictDoNothing`), `inviteProjectMember`, `updateProjectMemberRole`, `removeProjectMember` (owner-protected), `removeProjectTeam`, `findProjectCandidate`.

## 7. Frontend component changes

- `src/api.ts` — `listProjects`/`getProject` now carry `role`; `getProjectMembers` returns full member details; new endpoints: `getProjectTeams`, `addProjectTeam`, `removeProjectTeam`, `findProjectCandidate`, `addProjectMember`, `updateProjectMember`, `removeProjectMember`, `getProjectPermissions`; `createProject` accepts `teamId` + `members`.
- `src/views/ProjectsView.vue` — Create modal extended with the team dropdown + live member rows + per-member role dropdowns + locked Admin row (creator); role pill on every card; Rename/Members/Delete buttons shown only for permitted roles; new Members management dialog (pending role changes and removals + Save changes, add-team panel, invite-by-email panel, associated teams list with remove).
- `src/components/kanbanBoard.ts` — exposes `role` and `canDo(permission)`; members from the real `GET /api/projects/:id/members` feed the assignee dropdown.
- `src/components/KanbanBoard.vue` — "New Issue +" and per-column "+" hidden without `create_issues`; passes `role` to the issue modal.
- `src/components/IssueModal.vue` — new `role` prop; fields disabled without `edit_issues`; Delete hidden without `delete_issues`; Assignee disabled without `assign_issues`; Developer submit sends only `{ columnId, position }`; assignee selection is now actually submitted (previously the dropdown was rendered but never sent).

## 8. Project creation and role assignment workflow

1. "Create Project" opens the existing modal.
2. Enter a name; optionally pick a team from the dropdown (all teams the user belongs to, via `GET /api/teams`).
3. The selected team's current members appear immediately with role dropdowns (initial values mapped from team roles: admin → Project Manager, otherwise the same role). The creator is shown once as **Admin (locked)**.
4. Roles are editable per member; Admin is never an option.
5. "Create project" sends `{ name, teamId, members }` in one request; the server snapshots the team's real members inside one transaction. Failures (409 team-changed, 403 not-a-team-member, etc.) keep the modal open with the form values intact.
6. Team selection remains optional — a personal project simply omits `teamId`.

## 9. Snapshot-based team membership behaviour

- Adding a team creates explicit `project_members` rows for the team's **current** members only (verified in tests with a member joining the team afterwards).
- No synchronisation between `team_members` and `project_members` exists anywhere; team role changes never touch project roles and vice versa (tested).
- Re-adding a team (or adding overlapping teams) never duplicates memberships and preserves existing project roles (`onConflictDoNothing`).
- Removing a team association never removes memberships (see §14).

## 10. Individual invitation functionality

- Admin/PM look a registered user up by exact email (`GET /api/projects/:id/candidates`) — same UX as the Teams Page — then invite with a role chosen from PM/Senior/Developer.
- Invitations are immediate memberships (the existing Teams architecture has no pending-invitation state; nothing to accept). Duplicates return 409; Admin cannot be granted.
- The invitation applies to that project only.

## 11. Final permissions matrix

| Permission | Admin | Project Manager | Senior Developer | Developer |
|---|---|---|---|---|
| View project | ✓ | ✓ | ✓ | ✓ |
| View Kanban board | ✓ | ✓ | ✓ | ✓ |
| Move issue status | ✓ | ✓ | ✓ | ✓ |
| Assign/reassign issues | ✓ | ✓ | ✓ | ✗ |
| Edit existing issues | ✓ | ✓ | ✓ | ✗ |
| Delete existing issues | ✓ | ✓ | ✓ | ✗ |
| Create tasks and issues | ✓ | ✓ | ✗ | ✗ |
| Edit project details | ✓ | ✓ | ✗ | ✗ |
| Add/remove teams | ✓ | ✓ | ✗ | ✗ |
| Invite individual members | ✓ | ✓ | ✗ | ✗ |
| Remove eligible project members | ✓ | ✓ | ✗ | ✗ |
| Change eligible member roles | ✓ | ✓ | ✗ | ✗ |
| Delete project | ✓ | ✗ | ✗ | ✗ |

Enforced by `PERMISSIONS_BY_ROLE` in [server/services/projectPermissions.ts](server/services/projectPermissions.ts) (backend) and mirrored for UI visibility in the Vue components. Ownership protections (single Admin, owner not removable/demotable, Admin not grantable) take precedence everywhere.

## 12. Backend security and authorisation checks

Every protected operation verifies: (1) a valid session (Bearer token via `requireSession`), (2) project membership, (3) the role permits the operation, (4) the resource belongs to the project. Concretely:

- Never trusts client-supplied user IDs/roles: team snapshots read `team_members` from the DB; the owner and acting roles come from `projects.ownerId`/`project_members`; Admin is not assignable (zod-level rejection).
- Non-members receive 404s for project/board/member/issue endpoints (existence is never leaked).
- Issue PATCH rejects cross-project column moves (400) and non-member assignees (400).
- Developer issue updates are allow-listed to `columnId`/`position`.
- Frontend visibility is cosmetic only — the same checks run server-side.

## 13. Files created

| File | Purpose |
|---|---|
| `server/db/schema/projectMembers.ts` | `project_members` table + assignable roles |
| `server/db/schema/projectTeams.ts` | `project_teams` table |
| `server/services/projectPermissions.ts` | Pure permission matrix helpers |
| `server/services/projectMembers.ts` | Membership/role/team services |
| `server/routes/projectMembers.test.ts` | 19 server tests: membership, matrix, security |
| `src/tests/projectMembersApi.test.ts` | 9 API-layer tests for the new endpoints |
| `drizzle/0008_blushing_hitman.sql` + `drizzle/meta/0008_snapshot.json` | Generated migration for `project_teams`/`project_members` |
| `PROJECT_ROLES_IMPLEMENTATION_REPORT.md` | This report |

## 14. Files modified and reasons for modification

| File | Reason |
|---|---|
| `server/db/schema/index.ts`, `server/db/schema/relations.ts` | Export new tables/relations/types |
| `server/db/schema/types.ts` | Fixed a latent circular import (imported `projects` from the barrel `./index.ts`), which made `drizzle-kit generate` crash with `Cannot access 'issues' before initialization` — required for the migration workflow |
| `server/routes/projects.ts` | Membership/team/permission endpoints + role-aware list/detail/create |
| `server/routes/issues.ts` | Permission enforcement (create/edit/delete/assign/move) |
| `server/routes/columns.ts` | Membership checks + Admin/PM restriction for board structure |
| `server/services/…` (new, §13) | Reusable permission/membership helpers |
| `src/api.ts` | New endpoints + role-bearing types |
| `src/views/ProjectsView.vue` | Team selection, member management, role labels, permission-aware actions |
| `src/components/kanbanBoard.ts` | Role + `canDo` exposure; real member list |
| `src/components/KanbanBoard.vue` | Permission-aware create buttons; role passed to modal |
| `src/components/IssueModal.vue` | Role-aware fields/delete/assign; Developer move-only payload; assignee now actually submitted |
| `server/routes/projects.test.ts` | One updated expectation (non-member delete now 404, matching detail-route leak protection) |
| `src/tests/ProjectsView.test.ts` | Updated fixtures (role) + new dialog/member-management tests |
| `src/tests/kanbanBoard.test.ts` | `role: 'admin'` fixture + new permission tests |

**Assumption (documented):** column create/rename/delete is not in the permission matrix; it is treated as board-structure management and restricted to Admin/PM. **Unresolved rule (documented):** removing a team association deliberately keeps the snapshot memberships (there is no per-membership provenance to know which team granted which membership); members are removed explicitly through the Members dialog. **Known gap (pre-existing, teammates' scope):** `GET /api/anchor-links/:projectId` still lacks session/membership checks.

## 15. Automated test results

**`npx vitest run --pool=vmThreads` → 470 passed / 0 failed across 32 test files** (Vitest 5.1.0).

This includes the new suites:

- `server/routes/projectMembers.test.ts` — 19 tests: snapshot semantics (defaults, overrides, 409 on stale team, creator dedupe, later-joiners excluded, re-add dedupe, role independence, team-removal keeps members), invitations (candidate lookup, duplicates, Admin rejection), role updates/removals, permissions endpoint, per-role matrix (Admin/PM/Senior/Developer), and security (non-member 404s, unauthenticated 401s, cross-project moves, non-member assignees).
- `src/tests/projectMembersApi.test.ts` — 9 tests for the new API-layer endpoints.
- Updated suites: `ProjectsView.test.ts` (role pills, permission-aware buttons, team selection in create, member management dialog), `kanbanBoard.test.ts` (role-aware controls, Developer move-only payload), `server/routes/projects.test.ts` (one updated expectation: non-member delete now 404).

Bugs found and fixed while making the new tests pass: missing `await`s on thenable drizzle queries in `issues.ts`, two variadic `.where()` calls (this drizzle version takes a single condition — the second condition was silently ignored, which would have let non-members add teams), and a fixture/typing cleanup.

## 16. Test coverage results

**`npx vitest run --coverage --pool=vmThreads` → thresholds passed (exit 0):**

| Metric | This task | Previous task's baseline |
|---|---|---|
| Statements | **74.35%** | 71.09% |
| Branches | **63.51%** | 61.22% |
| Functions | **67.31%** | 60.69% |
| Lines | **76.20%** | 72.53% |

The new permission/membership services and routes are strongly covered (the matrix tests exercise every role against every operation group). No coverage exclusions or threshold changes were made.

## 17. Linting and type-checking results

- **Lint** (`npx eslint . --max-warnings 0`): 24 errors + 15 warnings, **all pre-existing in teammates' files** (HomeView, SignUp, App.vue, settings schemas/routes, UserSettingsPanel, api.ts settings methods, IssueModal's two pre-existing warnings). Every file created or modified by this task lints with **0 errors**; the earlier complexity warning in `issues.ts` was also eliminated by the refactor.
- **Type check** (`npx vue-tsc -b`): 33 errors, **all pre-existing** in teammates' files (settings schemas/routes/tests, App.vue, HomeView.vue). Zero errors in the task's files.
- **Build** (`npm run build`): fails at the type-check step on the same pre-existing teammate errors — unchanged from before this task.
- **Migration/startup**: `npm run db:generate` ran cleanly; the real API starts against `data/app.db` with the new migration applied (HTTP 200 verified, no migration errors).

## 18. Manual testing instructions for all four roles

Prerequisite: run `npm run db:generate` (or start the API once to apply migrations), then `npm run dev`. Use real registered accounts (e.g. Ada creates, Grace/Linus join).

**Admin (project creator):** create a project with a team selected; verify the team's members appear with role dropdowns, your own row is locked Admin, and changing roles before creation saves them. On the Projects Page: your card shows "Admin", and Rename/Members/Delete are available. On the board: create/edit/delete/assign/move issues freely. In the Members dialog: change roles (Save changes), remove members, add another team, invite someone by email, remove a team association. Delete the project last.

**Project Manager:** ask the Admin to invite you as Project Manager. Verify: Rename + Members buttons appear, Delete does not; you can invite members and change their roles; you cannot remove or demote the owner; trying `role: admin` through the UI is impossible (no such option) and the API rejects it; you can create/edit/delete/assign/move issues; deleting the project is rejected (403).

**Senior Developer:** verify: no "New Issue +" buttons anywhere; you can open an issue, edit its details, delete it, change its Assignee, and move it between columns; the Members button is absent; Rename/Delete are absent on the card.

**Developer:** verify: no create buttons; opening an issue shows everything except Column disabled; submitting only moves the card; no Delete button; no Assignee changes (disabled); the Members/Rename/Delete card actions are absent. Direct-API check: `PATCH /api/issues/:id` with `{ name: "x" }` returns 403.

**Security spot-checks:** a non-member's `GET /api/projects/:id` returns 404; a removed member immediately gets 404s; assigning an issue to a non-member returns 400; moving an issue to another project's column returns 400; new team members do not appear in the project until invited.

## 19. Existing functionality preserved

Verified by the full regression run (§15: 470/470, including every pre-existing suite): login/logout and session auth, public Projects/Settings pages, personal project creation, ownership, listing and board navigation, Kanban search (title/description/assignee, highlight, dimming, restore), issue management for owners, navbar, Teams Page, all server route suites. The only intentional behaviour changes: deleting someone else's project now returns 404 instead of 403 for non-members (existence-leak protection), and board endpoints now require project membership (both with updated/added tests).

## 20. Assumptions and unresolved requirements

- Column create/rename/delete restricted to Admin/PM (not in the matrix) — assumption, see §14.
- Removing a team association preserves all memberships (no provenance tracking) — members are removed explicitly; flagged for a future `project_members.source` column if the team wants auto-revocation.
- Invitations are immediate (no pending-invitation architecture exists in the Teams implementation to reuse).
- No drag-and-drop exists in the current Kanban board; "moving an issue" means the edit dialog's Column selector. The Developer path now submits only the movement fields, so the UI and API both satisfy the move-only rule.
- Team roles with no safe mapping default to Developer via the Admin→PM fallback rule (documented in §8).
- `GET /api/anchor-links/:projectId` remains unauthenticated (pre-existing, teammates' scope; noted for the team).

## 21. Known limitations or outstanding issues

- Frontend: the Members dialog applies role changes/removals in sequence; a partial failure leaves earlier changes applied (acceptable, but not atomic). The create path IS atomic (single transaction).
- PMs can change another PM's role (the matrix allows "change eligible member roles"; only the owner is protected). If PM-over-PM demotion should be restricted, that is a one-line addition to the `updateProjectMemberRole` call sites.
- `issue position` is a raw float; Developer movement uses next-position-at-end when changing columns (matches the existing create behaviour).
- No drag-and-drop exists in the current Kanban board; "moving an issue" means the edit dialog's Column selector (unchanged from before this task).
- Repo-wide lint/type-check/build still fail on pre-existing teammate errors (§17) — unchanged by this task.
- `GET /api/anchor-links/:projectId` still lacks membership checks (pre-existing, teammates' scope).

---

*Nothing has been committed, pushed or merged. All changes are uncommitted working-tree changes on `Development`.*
