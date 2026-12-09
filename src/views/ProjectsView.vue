<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import { api } from '../api'
import { clearAuth, currentUser, sessionToken } from '../stores/auth'
import { can, PROJECT_PERMISSIONS } from '../../server/services/projectPermissions'
import type {
  AssignableProjectRole,
  ProjectMemberDetails,
  ProjectWithRole,
  Role,
  Team,
  TeamSummary,
} from '../../server/db/schema'

type AuthStatus = 'restoring' | 'authenticated' | 'anonymous'

// A stored token with no user yet means the session is still being restored
// in the background (see main.ts). Only when neither exists is the visitor
// definitely signed out.
const authStatus = computed<AuthStatus>(() => {
  if (currentUser.value) return 'authenticated'
  if (sessionToken.value) return 'restoring'
  return 'anonymous'
})

// --- Role display helpers (same labels/pills as the Teams pages) ---
const ROLE_LABELS: Record<Role, string> = {
  developer: 'Developer',
  senior_developer: 'Senior developer',
  project_manager: 'Project manager',
  admin: 'Admin',
}

const ROLE_PILL_CLASSES: Record<Role, string> = {
  developer: 'bg-gray-100 text-gray-700',
  senior_developer: 'bg-purple-50 text-purple-700',
  project_manager: 'bg-blue-50 text-blue-700',
  admin: 'bg-brand/10 text-brand',
}

// Team roles map to project roles for the initial dropdown values. Team admin
// cannot become project Admin (reserved for the owner), so it falls back to
// the closest operational role, Project Manager.
const TEAM_TO_PROJECT_ROLE: Record<Role, AssignableProjectRole> = {
  admin: 'project_manager',
  project_manager: 'project_manager',
  senior_developer: 'senior_developer',
  developer: 'developer',
}

function teamRoleToProjectRole(role: Role): AssignableProjectRole {
  return TEAM_TO_PROJECT_ROLE[role]
}

const ASSIGNABLE_ROLES: AssignableProjectRole[] = [
  'project_manager',
  'senior_developer',
  'developer',
]

function fullName(member: { firstName: string; lastName: string }) {
  return `${member.firstName} ${member.lastName}`.trim()
}

// A selected team member shown in the create/add-team panels, with their
// proposed PROJECT role (mapped from their team role).
type TeamMemberRow = {
  userId: string
  firstName: string
  lastName: string
  email: string
  role: AssignableProjectRole
}

// --- Shared button styles (full class names so Tailwind finds them) ---
const primaryButtonClass =
  'rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60'
const secondaryButtonClass =
  'rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-text-main transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60'
const dangerButtonClass =
  'rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60'

// --- Project list ---
const projects = ref<ProjectWithRole[]>([])
const isLoading = ref(false)
const loadError = ref('')

async function loadProjects() {
  isLoading.value = true
  loadError.value = ''
  try {
    projects.value = await api.listProjects()
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : 'Failed to load projects'

    // The session may have expired or been revoked. Confirm with the
    // current-user endpoint and fall back to the signed-out state.
    if (err instanceof Error && /session|authentication/i.test(err.message)) {
      try {
        await api.getCurrentUser()
      } catch {
        clearAuth()
      }
    }
  } finally {
    isLoading.value = false
  }
}

// Load projects only after the session has been verified.
watch(
  authStatus,
  (status) => {
    if (status === 'authenticated') void loadProjects()
  },
  { immediate: true },
)

// Permission helpers for a project card (backend enforces the same rules).
const canEditProject = (project: ProjectWithRole) =>
  can(project.role, PROJECT_PERMISSIONS.EDIT_PROJECT)
const canDeleteProject = (project: ProjectWithRole) =>
  can(project.role, PROJECT_PERMISSIONS.DELETE_PROJECT)
const canManageMembers = (project: ProjectWithRole) =>
  can(project.role, PROJECT_PERMISSIONS.MANAGE_MEMBERS)

// --- Create / rename dialog ---
type FormMode = 'create' | 'rename'

const formDialog = ref<HTMLDialogElement | null>(null)
const formMode = ref<FormMode>('create')
const editingProject = ref<ProjectWithRole | null>(null)
const title = ref('')
const formError = ref('')
const isSubmitting = ref(false)
const titleInputEl = ref<HTMLInputElement | null>(null)

// Team selection inside the create dialog. Everything below is temporary form
// state; nothing is saved until the user confirms creation.
const teams = ref<TeamSummary[]>([])
const teamsLoading = ref(false)
const teamsError = ref('')
const selectedTeamId = ref('')
const selectedTeam = ref<TeamSummary | null>(null)
const teamMemberRows = ref<TeamMemberRow[]>([])
const memberRoles = reactive<Record<string, AssignableProjectRole>>({})

async function loadTeams() {
  teamsLoading.value = true
  teamsError.value = ''
  try {
    teams.value = await api.getTeams()
  } catch (err) {
    teamsError.value = err instanceof Error ? err.message : 'Failed to load teams'
  } finally {
    teamsLoading.value = false
  }
}

// When a team is picked, show its current members with per-member role
// dropdowns. The creator (owner) is never listed: they are already the Admin.
async function onTeamSelected() {
  selectedTeam.value = teams.value.find((t) => t.id === selectedTeamId.value) ?? null
  teamMemberRows.value = []
  for (const key of Object.keys(memberRoles)) delete memberRoles[key]

  if (!selectedTeam.value) return
  try {
    const team = await api.getTeam(selectedTeam.value.id)
    teamMemberRows.value = team.members
      .filter((m) => m.userId !== currentUser.value?.id)
      .map((m) => ({
        userId: m.userId,
        firstName: m.firstName,
        lastName: m.lastName,
        email: m.email,
        role: teamRoleToProjectRole(m.role),
      }))
    for (const row of teamMemberRows.value) memberRoles[row.userId] = row.role
  } catch (err) {
    teamsError.value = err instanceof Error ? err.message : 'Failed to load team members'
  }
}

function openCreateDialog() {
  formMode.value = 'create'
  editingProject.value = null
  title.value = ''
  formError.value = ''
  selectedTeamId.value = ''
  selectedTeam.value = null
  teamMemberRows.value = []
  for (const key of Object.keys(memberRoles)) delete memberRoles[key]
  formDialog.value?.showModal()
  titleInputEl.value?.focus()
  if (teams.value.length === 0) void loadTeams()
}

function openRenameDialog(project: ProjectWithRole) {
  formMode.value = 'rename'
  editingProject.value = project
  title.value = project.name
  formError.value = ''
  formDialog.value?.showModal()
  titleInputEl.value?.focus()
}

function closeFormDialog() {
  if (isSubmitting.value) return
  formDialog.value?.close()
  formError.value = ''
}

async function submitForm() {
  if (isSubmitting.value) return

  const name = title.value.trim()
  if (!name) {
    formError.value = 'Please enter a project title.'
    return
  }

  isSubmitting.value = true
  formError.value = ''
  try {
    if (formMode.value === 'rename' && editingProject.value) {
      const updated = await api.renameProject(editingProject.value.id, { name })
      projects.value = projects.value.map((p) => (p.id === updated.id ? { ...p, ...updated } : p))
    } else {
      // The team's members are snapshotted server-side at confirmation time;
      // the client only sends its role choices for those members.
      const created = await api.createProject({
        name,
        teamId: selectedTeam.value?.id,
        members: teamMemberRows.value.map((m) => ({
          userId: m.userId,
          role: memberRoles[m.userId] ?? 'developer',
        })),
      })
      projects.value = [...projects.value, { ...created }]
    }
    formDialog.value?.close()
    title.value = ''
  } catch (err) {
    // Preserve the form values so a recoverable failure can be retried.
    formError.value = err instanceof Error ? err.message : 'Failed to save project'
  } finally {
    isSubmitting.value = false
  }
}

// --- Delete dialog ---
const deleteDialog = ref<HTMLDialogElement | null>(null)
const deletingProject = ref<ProjectWithRole | null>(null)
const deleteError = ref('')
const isDeleting = ref(false)

function openDeleteDialog(project: ProjectWithRole) {
  deletingProject.value = project
  deleteError.value = ''
  deleteDialog.value?.showModal()
}

function closeDeleteDialog() {
  if (isDeleting.value) return
  deleteDialog.value?.close()
}

async function confirmDelete() {
  if (isDeleting.value || !deletingProject.value) return

  const id = deletingProject.value.id
  isDeleting.value = true
  deleteError.value = ''
  try {
    await api.deleteProject(id)
    projects.value = projects.value.filter((p) => p.id !== id)
    deleteDialog.value?.close()
    deletingProject.value = null
  } catch (err) {
    deleteError.value = err instanceof Error ? err.message : 'Failed to delete project'
  } finally {
    isDeleting.value = false
  }
}

// --- Member management dialog (Admin and Project Manager) ---
const manageDialog = ref<HTMLDialogElement | null>(null)
const manageProject = ref<ProjectWithRole | null>(null)
const members = ref<ProjectMemberDetails[]>([])
const projectTeams = ref<(Team & { addedAt: string })[]>([])
const manageLoading = ref(false)
const manageError = ref('')
const manageSuccess = ref('')

// Pending edits: applied only when "Save changes" is clicked.
const pendingRoles = reactive<Record<string, AssignableProjectRole>>({})
const pendingRemovals = ref<Set<string>>(new Set())
const isSavingMembers = ref(false)

// Adding a team from inside the dialog (its own confirmation step).
const addTeamOpen = ref(false)
const addTeamId = ref('')
const addTeamRows = ref<TeamMemberRow[]>([])
const addTeamRoles = reactive<Record<string, AssignableProjectRole>>({})
const addTeamBusy = ref(false)

// Inviting an individual user by email (its own confirmation step).
const inviteOpen = ref(false)
const inviteEmail = ref('')
const inviteRole = ref<AssignableProjectRole>('developer')
const inviteCandidate = ref<{
  userId: string
  firstName: string
  lastName: string
  email: string
} | null>(null)
const inviteBusy = ref(false)

function resetManageState() {
  pendingRemovals.value = new Set()
  for (const key of Object.keys(pendingRoles)) delete pendingRoles[key]
  manageError.value = ''
  manageSuccess.value = ''
  addTeamOpen.value = false
  addTeamId.value = ''
  addTeamRows.value = []
  for (const key of Object.keys(addTeamRoles)) delete addTeamRoles[key]
  inviteOpen.value = false
  inviteEmail.value = ''
  inviteRole.value = 'developer'
  inviteCandidate.value = null
}

async function openManageDialog(project: ProjectWithRole) {
  manageProject.value = project
  resetManageState()
  manageLoading.value = true
  manageDialog.value?.showModal()
  // The add-team panel needs the user's teams; load them lazily like the
  // create dialog does.
  if (teams.value.length === 0) void loadTeams()
  try {
    const [loadedMembers, loadedTeams] = await Promise.all([
      api.getProjectMembers(project.id),
      api.getProjectTeams(project.id),
    ])
    members.value = loadedMembers
    projectTeams.value = loadedTeams
  } catch (err) {
    manageError.value = err instanceof Error ? err.message : 'Failed to load members'
  } finally {
    manageLoading.value = false
  }
}

function closeManageDialog() {
  if (isSavingMembers.value) return
  manageDialog.value?.close()
}

function roleFor(member: ProjectMemberDetails): AssignableProjectRole {
  // Only called for non-owner rows (owners render a locked pill instead).
  return pendingRoles[member.userId] ?? (member.role as AssignableProjectRole)
}

function setRole(member: ProjectMemberDetails, role: AssignableProjectRole) {
  if (member.isOwner) return
  pendingRoles[member.userId] = role
}

function toggleRemove(member: ProjectMemberDetails) {
  if (member.isOwner) return
  const next = new Set(pendingRemovals.value)
  if (next.has(member.userId)) {
    next.delete(member.userId)
  } else {
    next.add(member.userId)
  }
  pendingRemovals.value = next
}

async function saveMemberChanges() {
  if (isSavingMembers.value || !manageProject.value) return
  const projectId = manageProject.value.id
  isSavingMembers.value = true
  manageError.value = ''
  manageSuccess.value = ''
  try {
    for (const [userId, role] of Object.entries(pendingRoles)) {
      await api.updateProjectMember(projectId, userId, { role })
    }
    for (const userId of pendingRemovals.value) {
      await api.removeProjectMember(projectId, userId)
    }
    members.value = await api.getProjectMembers(projectId)
    pendingRemovals.value = new Set()
    for (const key of Object.keys(pendingRoles)) delete pendingRoles[key]
    manageSuccess.value = 'Members updated'
  } catch (err) {
    manageError.value = err instanceof Error ? err.message : 'Failed to save member changes'
  } finally {
    isSavingMembers.value = false
  }
}

async function onAddTeamSelected() {
  addTeamRows.value = []
  for (const key of Object.keys(addTeamRoles)) delete addTeamRoles[key]
  if (!addTeamId.value || !manageProject.value) return
  try {
    const team = await api.getTeam(addTeamId.value)
    addTeamRows.value = team.members
      .filter((m) => m.userId !== manageProject.value?.ownerId)
      .map((m) => ({
        userId: m.userId,
        firstName: m.firstName,
        lastName: m.lastName,
        email: m.email,
        role: teamRoleToProjectRole(m.role),
      }))
    for (const row of addTeamRows.value) addTeamRoles[row.userId] = row.role
  } catch (err) {
    manageError.value = err instanceof Error ? err.message : 'Failed to load team members'
  }
}

async function confirmAddTeam() {
  if (!manageProject.value || !addTeamId.value || addTeamBusy.value) return
  addTeamBusy.value = true
  manageError.value = ''
  manageSuccess.value = ''
  try {
    await api.addProjectTeam(manageProject.value.id, {
      teamId: addTeamId.value,
      members: addTeamRows.value.map((m) => ({
        userId: m.userId,
        role: addTeamRoles[m.userId] ?? 'developer',
      })),
    })
    members.value = await api.getProjectMembers(manageProject.value.id)
    projectTeams.value = await api.getProjectTeams(manageProject.value.id)
    addTeamOpen.value = false
    addTeamId.value = ''
    addTeamRows.value = []
    manageSuccess.value = 'Team added'
  } catch (err) {
    manageError.value = err instanceof Error ? err.message : 'Failed to add team'
  } finally {
    addTeamBusy.value = false
  }
}

async function removeProjectTeam(teamId: string) {
  if (!manageProject.value) return
  manageError.value = ''
  manageSuccess.value = ''
  try {
    await api.removeProjectTeam(manageProject.value.id, teamId)
    projectTeams.value = await api.getProjectTeams(manageProject.value.id)
    manageSuccess.value =
      'Team association removed. Existing members keep their access; remove them individually if needed.'
  } catch (err) {
    manageError.value = err instanceof Error ? err.message : 'Failed to remove team'
  }
}

async function findInviteCandidate() {
  if (!manageProject.value) return
  inviteCandidate.value = null
  manageError.value = ''
  manageSuccess.value = ''
  if (!inviteEmail.value.trim()) {
    manageError.value = 'Enter an email address'
    return
  }
  try {
    inviteCandidate.value = await api.findProjectCandidate(
      manageProject.value.id,
      inviteEmail.value,
    )
  } catch (err) {
    manageError.value = err instanceof Error ? err.message : 'Failed to find user'
  }
}

async function confirmInvite() {
  if (!manageProject.value || !inviteCandidate.value || inviteBusy.value) return
  inviteBusy.value = true
  manageError.value = ''
  manageSuccess.value = ''
  const candidate = inviteCandidate.value
  try {
    await api.addProjectMember(manageProject.value.id, {
      userId: candidate.userId,
      role: inviteRole.value,
    })
    members.value = await api.getProjectMembers(manageProject.value.id)
    inviteCandidate.value = null
    inviteEmail.value = ''
    inviteRole.value = 'developer'
    manageSuccess.value = `${candidate.firstName} ${candidate.lastName} invited`
  } catch (err) {
    manageError.value = err instanceof Error ? err.message : 'Failed to invite member'
  } finally {
    inviteBusy.value = false
  }
}

function hasPendingChanges() {
  return Object.keys(pendingRoles).length > 0 || pendingRemovals.value.size > 0
}
</script>

<template>
  <main class="mx-auto max-w-5xl px-4 py-10">
    <header class="flex flex-wrap items-center justify-between gap-4">
      <h1 class="text-2xl font-semibold text-text-main">My Projects</h1>

      <button
        v-if="authStatus === 'authenticated'"
        type="button"
        :class="primaryButtonClass"
        @click="openCreateDialog"
      >
        Create Project
      </button>
    </header>

    <!-- Session still being restored in the background -->
    <p v-if="authStatus === 'restoring'" class="mt-4 text-text-secondary">
      Restoring your session…
    </p>

    <!-- Definitely signed out -->
    <section
      v-else-if="authStatus === 'anonymous'"
      class="mt-8 rounded-xl border border-border bg-background p-8 text-center shadow-sm"
    >
      <h2 class="text-lg font-semibold text-text-main">Sign in to view your projects</h2>
      <p class="mt-2 text-sm text-text-secondary">
        You need to be signed in to create and manage projects.
      </p>
      <RouterLink
        to="/login"
        class="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
      >
        Log in
      </RouterLink>
    </section>

    <!-- Signed in -->
    <template v-else>
      <p v-if="isLoading" class="mt-4 text-text-secondary">Loading projects…</p>

      <p v-else-if="loadError" class="mt-4 text-red-700" role="alert">
        {{ loadError }}
        <button
          type="button"
          class="font-medium underline outline-none focus-visible:ring-2 focus-visible:ring-brand"
          @click="loadProjects"
        >
          Try again
        </button>
      </p>

      <section
        v-else-if="projects.length === 0"
        class="mt-8 rounded-xl border border-dashed border-border bg-background p-8 text-center"
      >
        <h2 class="text-lg font-semibold text-text-main">No projects yet</h2>
        <p class="mt-2 text-sm text-text-secondary">Create your first project to get started.</p>
      </section>

      <ul v-else class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <li
          v-for="project in projects"
          :key="project.id"
          class="flex flex-col rounded-xl border border-border bg-background p-4 shadow-sm transition hover:shadow-md"
        >
          <div class="flex items-start justify-between gap-2">
            <RouterLink
              :to="`/project/${project.id}`"
              class="rounded-md text-base font-semibold text-text-main outline-none transition-colors hover:text-brand focus-visible:text-brand focus-visible:ring-2 focus-visible:ring-brand"
            >
              {{ project.name }}
            </RouterLink>
            <span
              class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium"
              :class="ROLE_PILL_CLASSES[project.role]"
            >
              {{ ROLE_LABELS[project.role] }}
            </span>
          </div>

          <div class="mt-4 flex items-center justify-end gap-2">
            <button
              v-if="canEditProject(project)"
              type="button"
              class="rounded-md px-2 py-1 text-xs font-medium text-text-secondary outline-none transition-colors hover:text-brand focus-visible:ring-2 focus-visible:ring-brand"
              :aria-label="`Rename ${project.name}`"
              @click="openRenameDialog(project)"
            >
              Rename
            </button>

            <button
              v-if="canManageMembers(project)"
              type="button"
              class="rounded-md px-2 py-1 text-xs font-medium text-text-secondary outline-none transition-colors hover:text-brand focus-visible:ring-2 focus-visible:ring-brand"
              :aria-label="`Manage members of ${project.name}`"
              @click="openManageDialog(project)"
            >
              Members
            </button>

            <button
              v-if="canDeleteProject(project)"
              type="button"
              class="rounded-md px-2 py-1 text-xs font-medium text-text-secondary outline-none transition-colors hover:text-red-600 focus-visible:ring-2 focus-visible:ring-red-500"
              :aria-label="`Delete ${project.name}`"
              @click="openDeleteDialog(project)"
            >
              Delete
            </button>
          </div>
        </li>
      </ul>
    </template>

    <!-- Create / rename dialog -->
    <dialog
      ref="formDialog"
      class="m-auto w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-lg"
      @cancel.prevent="closeFormDialog"
    >
      <h2 class="text-lg font-semibold text-text-main">
        {{ formMode === 'create' ? 'Create project' : 'Rename project' }}
      </h2>

      <form class="mt-4" @submit.prevent="submitForm">
        <label for="project-title" class="block text-sm font-medium text-text-main">
          Project title
        </label>

        <input
          id="project-title"
          ref="titleInputEl"
          v-model="title"
          type="text"
          class="mt-1 block w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
          placeholder="e.g. Website redesign"
          :aria-invalid="!!formError"
          :aria-describedby="formError ? 'project-title-error' : undefined"
        />

        <!-- Team selection (create mode only) -->
        <template v-if="formMode === 'create'">
          <label for="project-team" class="mt-4 block text-sm font-medium text-text-main">
            Select team (optional)
          </label>
          <select
            id="project-team"
            v-model="selectedTeamId"
            class="mt-1 block w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
            :disabled="teamsLoading || isSubmitting"
            @change="onTeamSelected"
          >
            <option value="">No team — personal project</option>
            <option v-for="team in teams" :key="team.id" :value="team.id">
              {{ team.title }}
            </option>
          </select>
          <p v-if="teamsLoading" class="mt-1 text-xs text-text-secondary">Loading teams…</p>
          <p v-if="teamsError" class="mt-1 text-xs text-red-700">{{ teamsError }}</p>

          <!-- Selected team's members with per-member project roles -->
          <div v-if="selectedTeam && teamMemberRows.length > 0" class="mt-4">
            <p class="text-sm font-medium text-text-main">Project members</p>
            <div class="mt-2 max-h-56 overflow-y-auto rounded-lg border border-border bg-page/60">
              <div class="flex items-center justify-between gap-3 px-3 py-2">
                <span class="text-sm text-text-main">
                  {{ currentUser?.firstName }} {{ currentUser?.lastName }} (you)
                </span>
                <span
                  class="shrink-0 rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-medium text-brand"
                >
                  Admin (locked)
                </span>
              </div>
              <div
                v-for="row in teamMemberRows"
                :key="row.userId"
                class="flex items-center justify-between gap-3 border-t border-border px-3 py-2"
              >
                <span class="min-w-0 truncate text-sm text-text-main">
                  {{ fullName(row) }}
                  <span class="block truncate text-xs text-text-secondary">{{ row.email }}</span>
                </span>
                <select
                  v-model="memberRoles[row.userId]"
                  class="shrink-0 rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
                  :disabled="isSubmitting"
                  :aria-label="`Project role for ${fullName(row)}`"
                >
                  <option v-for="role in ASSIGNABLE_ROLES" :key="role" :value="role">
                    {{ ROLE_LABELS[role] }}
                  </option>
                </select>
              </div>
            </div>
          </div>
        </template>

        <p v-if="formError" id="project-title-error" class="mt-2 text-sm text-red-700" role="alert">
          {{ formError }}
        </p>

        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            :class="secondaryButtonClass"
            :disabled="isSubmitting"
            @click="closeFormDialog"
          >
            Cancel
          </button>

          <button type="submit" :class="primaryButtonClass" :disabled="isSubmitting">
            {{
              isSubmitting
                ? formMode === 'create'
                  ? 'Creating…'
                  : 'Saving…'
                : formMode === 'create'
                  ? 'Create project'
                  : 'Save changes'
            }}
          </button>
        </div>
      </form>
    </dialog>

    <!-- Delete confirmation dialog -->
    <dialog
      ref="deleteDialog"
      class="m-auto w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-lg"
      @cancel.prevent="closeDeleteDialog"
    >
      <h2 class="text-lg font-semibold text-text-main">Delete project?</h2>

      <p class="mt-2 text-sm text-text-secondary">
        “{{ deletingProject?.name }}” will be permanently deleted, including its board.
      </p>

      <p v-if="deleteError" class="mt-2 text-sm text-red-700" role="alert">
        {{ deleteError }}
      </p>

      <div class="mt-4 flex justify-end gap-2">
        <button
          type="button"
          :class="secondaryButtonClass"
          :disabled="isDeleting"
          @click="closeDeleteDialog"
        >
          Cancel
        </button>

        <button
          type="button"
          :class="dangerButtonClass"
          :disabled="isDeleting"
          @click="confirmDelete"
        >
          {{ isDeleting ? 'Deleting…' : 'Delete project' }}
        </button>
      </div>
    </dialog>

    <!-- Member management dialog -->
    <dialog
      ref="manageDialog"
      class="m-auto w-full max-w-lg rounded-xl border border-border bg-background p-6 shadow-lg"
      @cancel.prevent="closeManageDialog"
    >
      <h2 class="text-lg font-semibold text-text-main">Members — {{ manageProject?.name }}</h2>

      <p v-if="manageLoading" class="mt-3 text-sm text-text-secondary">Loading members…</p>

      <template v-else>
        <!-- Members list with pending role changes and removals -->
        <div class="mt-3 max-h-64 overflow-y-auto rounded-lg border border-border">
          <div
            v-for="member in members"
            :key="member.userId"
            class="flex items-center justify-between gap-3 px-3 py-2"
            :class="{ 'border-t border-border': member !== members[0] }"
          >
            <span class="min-w-0 flex-1 truncate text-sm text-text-main">
              {{ fullName(member) }}
              <span
                v-if="member.isOwner"
                class="ml-1 rounded-full border border-border px-2 py-0.5 text-xs text-text-secondary"
              >
                Owner
              </span>
              <span class="block truncate text-xs text-text-secondary">{{ member.email }}</span>
            </span>

            <!-- Owner: locked Admin pill -->
            <span
              v-if="member.isOwner"
              class="shrink-0 rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-medium text-brand"
            >
              Admin (locked)
            </span>

            <template v-else>
              <select
                :value="roleFor(member)"
                class="shrink-0 rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
                :disabled="isSavingMembers"
                :aria-label="`Project role for ${fullName(member)}`"
                @change="
                  setRole(
                    member,
                    ($event.target as HTMLSelectElement).value as AssignableProjectRole,
                  )
                "
              >
                <option v-for="role in ASSIGNABLE_ROLES" :key="role" :value="role">
                  {{ ROLE_LABELS[role] }}
                </option>
              </select>
              <button
                type="button"
                class="shrink-0 rounded-md px-2 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand"
                :class="
                  pendingRemovals.has(member.userId)
                    ? 'text-brand'
                    : 'text-text-secondary hover:text-red-600'
                "
                :disabled="isSavingMembers"
                @click="toggleRemove(member)"
              >
                {{ pendingRemovals.has(member.userId) ? 'Undo' : 'Remove' }}
              </button>
            </template>
          </div>
        </div>

        <div class="mt-3 flex items-center justify-between gap-3">
          <p v-if="hasPendingChanges()" class="text-xs text-text-secondary">
            Changes apply when you save.
          </p>
          <button
            type="button"
            :class="primaryButtonClass"
            :disabled="isSavingMembers || !hasPendingChanges()"
            @click="saveMemberChanges"
          >
            {{ isSavingMembers ? 'Saving…' : 'Save changes' }}
          </button>
        </div>

        <!-- Teams associated with the project -->
        <div class="mt-5">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-sm font-semibold text-text-main">Teams</h3>
            <button
              v-if="!addTeamOpen"
              type="button"
              class="rounded-lg border border-brand px-3 py-1 text-sm font-medium text-brand transition-colors hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              @click="addTeamOpen = true"
            >
              + Add team
            </button>
          </div>

          <ul
            v-if="projectTeams.length > 0"
            class="mt-2 divide-y divide-border rounded-lg border border-border"
          >
            <li
              v-for="team in projectTeams"
              :key="team.id"
              class="flex items-center justify-between gap-3 px-3 py-2"
            >
              <span class="min-w-0 flex-1 truncate text-sm text-text-main">{{ team.title }}</span>
              <button
                type="button"
                class="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-text-secondary outline-none transition-colors hover:text-red-600 focus-visible:ring-2 focus-visible:ring-brand"
                @click="removeProjectTeam(team.id)"
              >
                Remove
              </button>
            </li>
          </ul>
          <p v-else class="mt-2 text-sm text-text-secondary">
            No teams associated with this project.
          </p>

          <!-- Add-team panel: select team, tweak roles, confirm -->
          <div
            v-if="addTeamOpen"
            class="mt-3 space-y-3 rounded-lg border border-border bg-page/60 p-3"
          >
            <select
              v-model="addTeamId"
              aria-label="Choose a team to add"
              class="block w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
              :disabled="addTeamBusy"
              @change="onAddTeamSelected"
            >
              <option value="" disabled>Choose a team…</option>
              <option v-for="team in teams" :key="team.id" :value="team.id">
                {{ team.title }}
              </option>
            </select>
            <div v-if="addTeamRows.length > 0" class="max-h-44 space-y-2 overflow-y-auto">
              <div
                v-for="row in addTeamRows"
                :key="row.userId"
                class="flex items-center justify-between gap-3"
              >
                <span class="min-w-0 flex-1 truncate text-sm text-text-main">{{
                  fullName(row)
                }}</span>
                <select
                  v-model="addTeamRoles[row.userId]"
                  class="shrink-0 rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
                  :disabled="addTeamBusy"
                  :aria-label="`Project role for ${fullName(row)}`"
                >
                  <option v-for="role in ASSIGNABLE_ROLES" :key="role" :value="role">
                    {{ ROLE_LABELS[role] }}
                  </option>
                </select>
              </div>
            </div>
            <div class="flex justify-end gap-2">
              <button
                type="button"
                :class="secondaryButtonClass"
                :disabled="addTeamBusy"
                @click="addTeamOpen = false"
              >
                Cancel
              </button>
              <button
                type="button"
                :class="primaryButtonClass"
                :disabled="addTeamBusy || !addTeamId"
                @click="confirmAddTeam"
              >
                {{ addTeamBusy ? 'Adding…' : 'Add team' }}
              </button>
            </div>
          </div>
        </div>

        <!-- Invite an individual user by email -->
        <div class="mt-5">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-sm font-semibold text-text-main">Invite member</h3>
            <button
              v-if="!inviteOpen"
              type="button"
              class="rounded-lg border border-brand px-3 py-1 text-sm font-medium text-brand transition-colors hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              @click="inviteOpen = true"
            >
              + Invite
            </button>
          </div>

          <div
            v-if="inviteOpen"
            class="mt-3 space-y-3 rounded-lg border border-border bg-page/60 p-3"
          >
            <form class="flex flex-wrap items-center gap-2" @submit.prevent="findInviteCandidate">
              <label class="min-w-0 flex-1">
                <span class="sr-only">Email address</span>
                <input
                  v-model="inviteEmail"
                  type="email"
                  placeholder="Email address"
                  autocomplete="off"
                  class="block w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
                />
              </label>
              <button type="submit" :class="primaryButtonClass" :disabled="inviteBusy">Find</button>
            </form>

            <div
              v-if="inviteCandidate"
              class="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background p-3"
            >
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-semibold text-text-main">
                  {{ inviteCandidate.firstName }} {{ inviteCandidate.lastName }}
                </span>
                <span class="block truncate text-xs text-text-secondary">{{
                  inviteCandidate.email
                }}</span>
              </span>
              <select
                v-model="inviteRole"
                class="rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30"
                :disabled="inviteBusy"
                aria-label="Project role for the invited user"
              >
                <option v-for="role in ASSIGNABLE_ROLES" :key="role" :value="role">
                  {{ ROLE_LABELS[role] }}
                </option>
              </select>
              <button
                type="button"
                :class="primaryButtonClass"
                :disabled="inviteBusy"
                @click="confirmInvite"
              >
                {{ inviteBusy ? 'Inviting…' : 'Invite' }}
              </button>
            </div>
          </div>
        </div>

        <p v-if="manageError" class="mt-3 text-sm text-red-700" role="alert">{{ manageError }}</p>
        <p v-if="manageSuccess" class="mt-3 text-sm text-green-700" role="status">
          {{ manageSuccess }}
        </p>
      </template>

      <div class="mt-4 flex justify-end">
        <button type="button" :class="secondaryButtonClass" @click="closeManageDialog">
          Close
        </button>
      </div>
    </dialog>
  </main>
</template>
