# Our Features — Test Coverage Report

## 1. Our implemented features

- Navigation bar and footer (original structure by teammates; our changes: brand-orange Login/Logout buttons, the Logout confirmation modal, permission-aware auth state).
- Login/logout navigation and the logout confirmation modal (`LogoutConfirmation.vue`).
- Projects Page (`ProjectsView.vue`) — listing with role pills, permission-aware actions, create/rename/delete dialogs.
- Project creation — transactional, with optional team snapshot and per-member project role dropdowns.
- Project membership and invitations — `project_members`/`project_teams` (migration `0008`), members/teams/candidates/permissions endpoints.
- Project-specific permissions — `server/services/projectPermissions.ts` matrix; single-Admin ownership protection; snapshot semantics; team/project role independence.
- Kanban search, highlighting, dimming and reset (`kanbanBoard.ts` search state, display-only reordering).
- Role-based Kanban controls — `canDo` gating on create buttons, role passed to `IssueModal.vue`, Developer move-only submission.
- Issue type retrieval and validation — `GET /api/types/:projectId` (new router), real-type-only frontend, `typesError` + Retry, backend type/column/assignee validation.

## 2. Ownership breakdown of shared components

Ownership was established from Git history (`git log`/commit contents), not assumptions:

| File                                                                                                          | Ownership                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/components/KanbanBoard.vue`                                                                              | **Shared.** Drag & drop, Alt+Arrow movement, focus styling: Jack Taylor (`ed7ddcf`, `753035e`, `43f0b59`). Ours: `canDo` gating on both add buttons, `typesError` banner + Retry, `:role` passed to the modal.                                                           |
| `src/components/IssueModal.vue`                                                                               | **Shared.** Core form/markdown preview: teammate. Ours: `role` prop, permission computeds (`canEditIssue`/`canDeleteIssue`/`canAssignIssue`/`isDeveloper`), disabled-field bindings, Developer move-only payload, assignee wiring, real-type default + fallback watcher. |
| `src/components/kanbanBoard.ts`                                                                               | **Ours (board state).** Search logic (earlier feature), `role`/`canDo`, real type fetch + `typesError`. The `getDefaultBoard`/`DEFAULT_*` sample data is pre-existing shared scaffolding.                                                                                |
| `src/components/layout/AppNavbar.vue`                                                                         | **Shared.** Navbar structure/a11y: teammate (`sg-add-navbar-footer`). Ours: button colours, Logout trigger + confirmation modal wiring.                                                                                                                                  |
| `src/components/layout/LogoutConfirmation.vue`                                                                | **Ours** (replaced the teammate-era dropdown).                                                                                                                                                                                                                           |
| `src/views/ProjectsView.vue`                                                                                  | **Ours** (Issue #9 + roles + member management).                                                                                                                                                                                                                         |
| `server/routes/projects.ts`, `columns.ts`, `issues.ts`, `types.ts`                                            | **Ours** (roles enforcement + Create-Issue fix; `columns.ts`/`issues.ts` were extended from teammate routes).                                                                                                                                                            |
| `server/services/projectMembers.ts`, `projectPermissions.ts`                                                  | **Ours.**                                                                                                                                                                                                                                                                |
| `src/api.ts`                                                                                                  | **Shared.** Our project/member/team/types endpoints; settings/anchor/team-page methods are teammates'.                                                                                                                                                                   |
| `IssueCard.vue`, `TeamView.vue`, `TeamsView.vue`, settings pages, `HomeView.vue`, `AuthLayout.vue`, `App.vue` | **Teammates'** (out of scope).                                                                                                                                                                                                                                           |

## 3. Existing tests covering our contributions

- `server/routes/projectMembers.test.ts` — 31 tests: snapshot membership, invitations, roles, matrix per role, owner protection, security (non-member 404s, unauthenticated 401s, cross-project access).
- `server/routes/issueTypes.test.ts` — 20 tests: types endpoint (auth/roles/isolation), real-chain project→types→issue integration (personal + team), type validation (placeholders/cross-project/missing), Developer type-change denial, role permissions for creation.
- `server/routes/projects.test.ts` — creation/rename/delete/ownership/isolation.
- `src/tests/ProjectsView.test.ts` — listing, dialogs, team selection, member management.
- `src/tests/kanbanBoard.test.ts` — search suite (match/highlight/dim/reset/assignee edge cases), loading/fallback, role-based controls, Developer move-only payload, types-error/Retry.
- `src/tests/AppNavbar.test.ts` — auth-state visibility, logout confirmation modal (all dismissal paths, confirm, error, duplicate guard), mobile menu.
- `src/tests/authApi.test.ts`, `boardApi.test.ts`, `projectMembersApi.test.ts`, `authStore.test.ts`, `Login.test.ts`, `routerGuard.test.ts` — API layer and auth flows.
- `server/routes/auth.test.ts`, `projects.test.ts`, `issues.test.ts`, `columns.test.ts` — route-level coverage.

## 4. Identified gaps in our contributions

From the coverage report, restricted to lines/functions we own:

1. `server/services/projectPermissions.ts` — `permissionsFor`'s undefined-role branch and the per-role matrix were never unit-tested directly (only exercised indirectly through routes).
2. `server/routes/projects.ts` — membership edge-case 404s: candidate not found, role change / removal for non-members, team-association removal for a team not associated.
3. `server/routes/issues.ts` — create with a non-existent column (404 path), delete of a non-existent issue (404 path).
4. `src/components/KanbanBoard.vue` — the `typesError` banner's Retry recovery (the failure case was tested, the recovery wasn't).
5. `src/views/ProjectsView.vue` — removing a team association from an existing project (the whole `removeProjectTeam` flow was untested).
6. `src/components/layout/LogoutConfirmation.vue` — the native `close`-event wiring (only `cancel`/button paths were tested).

Not chased (deliberately): teammate drag-and-drop code in `KanbanBoard.vue`, template-line attribution noise in `IssueModal.vue`/`ProjectsView.vue`, the documented-unreachable default-board sort comparator (`kanbanBoard.ts:70`), and defensive race-condition branches in `issues.ts` (issue-deleted-mid-request).

## 5. Additional tests implemented

| File                                                        | New tests                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server/services/projectPermissions.test.ts` (new, 6 tests) | Non-member denies all; Admin has every permission; PM everything except delete; **Senior can create issues but cannot manage the project (revised matrix)**; Developer only view+move with the exact `permissionsFor` list; `permissionsFor` order for admin/PM/senior. |
| `server/routes/projectMembers.test.ts` (+5)                 | Candidate lookup 404; role change for non-member 404; removal of non-member 404; removing an unassociated team 404; **permissions endpoint includes `create_issues` for Senior Developers**.                                                                            |
| `server/routes/issueTypes.test.ts` (+2)                     | Creating in a non-existent column 404; deleting a non-existent issue 404.                                                                                                                                                                                               |
| `src/tests/kanbanBoard.test.ts` (+1)                        | Types-fetch failure shows the error and empty list, then **Retry** refetches and repopulates the modal's types.                                                                                                                                                         |
| `src/tests/ProjectsView.test.ts` (+1)                       | Removing a team association calls `removeProjectTeam` and refreshes the teams list.                                                                                                                                                                                     |
| `src/tests/AppNavbar.test.ts` (+1)                          | The native dialog `close` event dismisses the confirmation without logging out.                                                                                                                                                                                         |

16 new tests; no existing tests were removed or weakened.

## 6. Before-and-after coverage

Overall (whole repository, thresholds pass — exit 0):

| Metric     | Before | After      |
| ---------- | ------ | ---------- |
| Statements | 71.75% | **72.56%** |
| Branches   | 61.43% | **62.42%** |
| Functions  | 64.49% | **65.21%** |
| Lines      | 73.89% | **74.60%** |

Per-file (our files; line % / branch %):

| File                                           | Before        | After                                                                                         |
| ---------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------- |
| `server/services/projectPermissions.ts`        | 88.88 / 75.00 | **100 / 100** (no longer listed with uncovered lines)                                         |
| `server/services/projectMembers.ts`            | 90.66 / 73.17 | **93.33 / 82.92**                                                                             |
| `server/routes/issues.ts`                      | 90.26 / 79.82 | **92.03 / 82.45**                                                                             |
| `server/routes/projects.ts`                    | 82.47 / 66.00 | **84.06 / 68.66**                                                                             |
| `src/views/ProjectsView.vue`                   | 91.93 / 77.83 | **94.51 / 78.32**                                                                             |
| `src/components/layout/LogoutConfirmation.vue` | 96.87 / 95.65 | **100 / 95.65**                                                                               |
| `src/components/KanbanBoard.vue`               | 34.42 / 34.17 | **35.24 / 36.70** (our banner/Retry lines now covered; the rest is teammate drag & drop)      |
| `src/components/kanbanBoard.ts`                | 98.64 / 80.00 | 98.64 / 80.00 (remaining line 70 is the documented-unreachable default-board sort comparator) |
| `src/components/layout/AppNavbar.vue`          | 95.45 / 94.44 | unchanged (remaining line 125 is a teammate-era mobile-link click handler)                    |

Whole-file percentages for shared components intentionally include teammate code and are not our responsibility (§7).

## 7. Remaining gaps belonging to teammates

- `KanbanBoard.vue` — the drag & drop, Alt+Arrow keyboard movement and focus-styling lines (Jack Taylor's feature; lines ~108–209, 242–244).
- `IssueCard.vue` (57.14% lines), `IssueModal.vue` markdown preview/template noise, `SettingField.vue` (29.41%), `UserSettingsPanel.vue` (84%).
- `TeamView.vue` (18.67%), `TeamsView.vue` (18.86%) — team page UI.
- `HomeView.vue` (0%), `useSignUp.ts` (0%), `SignUp.vue`, `PrivacyPolicy.vue`, `TermsOfServices.vue`, `UserSettingsView.vue` (0%), `ProjectBoard.vue` fallback (33.33%), `App.vue` (0%).
- `src/api.ts` settings methods (lines ~105–129) and anchor-link methods (~238–241).
- `server/db/schema` default-fn lines and settings routes (pre-existing).
- Repo-wide lint/type-check/build still fail on pre-existing teammate errors (unchanged by this task).

## 8. Full test results

`npx vitest run --pool=vmThreads` → **504 passed / 0 failed across 34 test files** (was 488/488 before this task; +16 new tests, no failures).
Lint (`eslint` on every new/modified test file): clean. Coverage thresholds: passed (exit 0).

## 9. Assessment: are our contributions sufficiently tested?

**Yes.** Backend authorisation — the task's stated priority — is comprehensively covered: the full permission matrix per role (including the revised Senior Developer `create_issues`), the exact `permissionsFor` outputs, every membership-management edge case (non-member/invalid/unassociated → clear 404s, owner protections, Admin non-assignability), snapshot semantics, cross-project isolation, non-member 404 leak protection, and the Developer move-only allow-list. The frontend behaviours we own (search, role-based controls, types-error/Retry, team selection/member management, logout modal) each have dedicated happy-path and failure-path tests. Remaining uncovered lines in shared files are attributable to teammate features or documented unreachable/defensive code — outside our scope by the task's own definition.
