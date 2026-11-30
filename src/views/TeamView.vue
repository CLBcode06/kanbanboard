<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '@/api.ts'
import type { Role, TeamWithMembers, UserWithPosts } from '@/../server/db/schema'

// Comes from the URL (/teams/:teamId) via `props: true` in the router.
const props = defineProps<{ teamId: string }>()

// TODO: get userId from session (hard-coded to Ann, an admin in the local dev database)
const userId = '81d792d0-899f-418d-8674-44979247bdad'

// Readable names for the role values stored in the database.
const ROLE_LABELS: Record<Role, string> = {
  developer: 'Developer',
  senior_developer: 'Senior developer',
  project_manager: 'Project manager',
  admin: 'Admin',
}

// Pill colours per role. Full class names are written out so Tailwind can find them.
const ROLE_PILL_CLASSES: Record<Role, string> = {
  developer: 'bg-gray-100 text-gray-700',
  senior_developer: 'bg-purple-50 text-purple-700',
  project_manager: 'bg-blue-50 text-blue-700',
  admin: 'bg-brand/10 text-brand',
}

// "Ann" + "Admin" -> "AA", for the avatar circle.
function initials(firstName: string, lastName: string) {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
}

// The database stores UTC like "2026-11-30 12:44:02"; show it as "30 Nov 2026".
function formatDate(dbDate: string) {
  return new Date(`${dbDate.replace(' ', 'T')}Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Shared look for the form inputs and buttons.
const inputClass =
  'mt-1 block w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30'
const buttonClass =
  'rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2'

// ---- Loading the team ----
const team = ref<TeamWithMembers | null>(null)
const loading = ref(true)
const loadError = ref('')

// The current user's role, found in the members list the server already sent.
const myRole = computed(() => team.value?.members.find((m) => m.userId === userId)?.role)
// Only decides what to SHOW; the server still checks permissions on every request.
const canManage = computed(() => myRole.value === 'admin' || myRole.value === 'project_manager')

async function loadTeam() {
  try {
    team.value = await api.getTeam(props.teamId, userId)
    title.value = team.value.title
    description.value = team.value.description
    loadError.value = ''
  } catch (e) {
    loadError.value = (e as Error).message
  }
}

// ---- Edit details form ----
const title = ref('')
const description = ref('')
const editError = ref('')
const editSuccess = ref('')

async function saveDetails() {
  editError.value = ''
  editSuccess.value = ''
  try {
    await api.updateTeam(props.teamId, userId, {
      title: title.value,
      description: description.value,
    })
    await loadTeam()
    editSuccess.value = 'Saved'
  } catch (e) {
    editError.value = (e as Error).message
  }
}

// ---- Add member form ----
const allUsers = ref<UserWithPosts[]>([])
const newMemberId = ref('')
const newMemberRole = ref<Role>('developer')
const addError = ref('')
const addSuccess = ref('')

// Everyone not already in the team.
const availableUsers = computed(() => {
  const memberIds = new Set(team.value?.members.map((m) => m.userId))
  return allUsers.value.filter((u) => !memberIds.has(u.id))
})

// Only admins may make someone an admin (the server enforces the same rule).
const roleOptions = computed(() =>
  (Object.keys(ROLE_LABELS) as Role[]).filter((r) => r !== 'admin' || myRole.value === 'admin'),
)

async function addMember() {
  addError.value = ''
  addSuccess.value = ''
  if (!newMemberId.value) {
    addError.value = 'Choose a user to add'
    return
  }
  try {
    await api.addTeamMember(props.teamId, userId, {
      userId: newMemberId.value,
      role: newMemberRole.value,
    })
    await loadTeam()
    addSuccess.value = 'Member added'
    newMemberId.value = ''
    newMemberRole.value = 'developer'
  } catch (e) {
    addError.value = (e as Error).message
  }
}

// ---- Remove member (admins only) ----
const router = useRouter()
const isAdmin = computed(() => myRole.value === 'admin')
// The member whose row is showing "Remove …?" (only one at a time).
const confirmingId = ref<string | null>(null)
const removeError = ref('')

function startRemove(memberId: string) {
  confirmingId.value = memberId
  removeError.value = ''
}

function cancelRemove() {
  confirmingId.value = null
  removeError.value = ''
}

async function removeMember(memberId: string) {
  removeError.value = ''
  try {
    await api.removeTeamMember(props.teamId, userId, memberId)
    confirmingId.value = null
    if (memberId === userId) {
      await router.push('/teams') // you've left the team, so go back to your list
      return
    }
    await loadTeam()
  } catch (e) {
    removeError.value = (e as Error).message // shown on the row being confirmed
  }
}

onMounted(async () => {
  await loadTeam()
  loading.value = false
  if (canManage.value) {
    try {
      allUsers.value = await api.getUsers()
    } catch (e) {
      addError.value = (e as Error).message
    }
  }
})
</script>

<template>
  <main class="mx-auto max-w-2xl px-4 py-10">
    <RouterLink
      to="/teams"
      class="text-sm text-text-secondary outline-none transition-colors hover:text-brand focus-visible:text-brand"
    >
      ← My teams
    </RouterLink>

    <p v-if="loading" class="mt-4 text-text-secondary">Loading team…</p>
    <p v-else-if="loadError" class="mt-4 text-red-700">{{ loadError }}</p>

    <template v-else-if="team">
      <header class="mt-4 flex items-start justify-between gap-4">
        <div class="min-w-0">
          <h1 class="text-2xl font-semibold text-text-main">{{ team.title }}</h1>
          <p class="mt-1 text-text-secondary">{{ team.description }}</p>
        </div>
        <span class="mt-2 shrink-0 text-sm text-text-secondary">
          {{ team.members.length }} {{ team.members.length === 1 ? 'member' : 'members' }}
        </span>
      </header>

      <!-- Members (everyone in the team can see this) -->
      <section class="mt-8">
        <h2 class="text-sm font-semibold uppercase tracking-wide text-text-secondary">Members</h2>
        <ul
          class="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-background shadow-sm"
        >
          <li v-for="member in team.members" :key="member.userId" class="px-4 py-3">
            <div class="flex items-center gap-4">
              <span
                aria-hidden="true"
                class="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-semibold text-brand"
              >
                {{ initials(member.firstName, member.lastName) }}
              </span>
              <span class="min-w-0 flex-1">
                <span class="flex items-center gap-2">
                  <span class="truncate font-semibold text-text-main">
                    {{ member.firstName }} {{ member.lastName }}
                  </span>
                  <span
                    v-if="member.userId === team.ownerId"
                    class="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs text-text-secondary"
                  >
                    Owner
                  </span>
                </span>
                <span class="block truncate text-sm text-text-secondary">
                  {{ member.email }} · Joined {{ formatDate(member.joinedAt) }}
                </span>
              </span>
              <span
                class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium"
                :class="ROLE_PILL_CLASSES[member.role]"
              >
                {{ ROLE_LABELS[member.role] }}
              </span>
              <button
                v-if="
                  isAdmin && member.userId !== team.ownerId && confirmingId !== member.userId
                "
                type="button"
                class="shrink-0 rounded-md px-2 py-1 text-sm text-text-secondary transition-colors hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                @click="startRemove(member.userId)"
              >
                Remove
              </button>
            </div>

            <!-- Inline confirm for this row -->
            <div v-if="confirmingId === member.userId" class="mt-3 pl-14">
              <div class="flex flex-wrap items-center justify-end gap-2">
                <span class="mr-auto text-sm text-text-main">
                  Remove {{ member.firstName }} {{ member.lastName }} from this team?
                </span>
                <button
                  type="button"
                  class="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                  @click="removeMember(member.userId)"
                >
                  Remove
                </button>
                <button
                  type="button"
                  class="rounded-lg border border-border px-3 py-1.5 text-sm text-text-main transition-colors hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  @click="cancelRemove"
                >
                  Cancel
                </button>
              </div>
              <p v-if="removeError" class="mt-2 text-sm text-red-700">{{ removeError }}</p>
            </div>
          </li>
        </ul>
      </section>

      <!-- Manage team (admins and project managers only) -->
      <section v-if="canManage" class="mt-8">
        <h2 class="text-sm font-semibold uppercase tracking-wide text-text-secondary">
          Manage team
        </h2>
        <div
          class="mt-3 divide-y divide-border rounded-xl border border-border bg-background shadow-sm"
        >
          <!-- Team details -->
          <form class="space-y-4 p-5" @submit.prevent="saveDetails">
            <h3 class="font-semibold text-text-main">Team details</h3>
            <label class="block">
              <span class="text-sm font-medium text-text-main">Title</span>
              <input v-model="title" maxlength="100" :class="inputClass" />
            </label>
            <label class="block">
              <span class="text-sm font-medium text-text-main">Description</span>
              <textarea
                v-model="description"
                maxlength="500"
                rows="3"
                :class="inputClass"
              ></textarea>
            </label>
            <div class="flex items-center justify-end gap-3">
              <p v-if="editError" class="mr-auto text-sm text-red-700">{{ editError }}</p>
              <p v-if="editSuccess" class="mr-auto text-sm text-green-700">{{ editSuccess }}</p>
              <button type="submit" :class="buttonClass">Save</button>
            </div>
          </form>

          <!-- Add member -->
          <form class="space-y-4 p-5" @submit.prevent="addMember">
            <h3 class="font-semibold text-text-main">Add member</h3>
            <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label class="block min-w-0 flex-1">
                <span class="text-sm font-medium text-text-main">User</span>
                <select v-model="newMemberId" :class="inputClass">
                  <option value="" disabled>Choose a user…</option>
                  <option v-for="user in availableUsers" :key="user.id" :value="user.id">
                    {{ user.firstName }} {{ user.lastName }} ({{ user.email }})
                  </option>
                </select>
              </label>
              <label class="block sm:w-48">
                <span class="text-sm font-medium text-text-main">Role</span>
                <select v-model="newMemberRole" :class="inputClass">
                  <option v-for="role in roleOptions" :key="role" :value="role">
                    {{ ROLE_LABELS[role] }}
                  </option>
                </select>
              </label>
              <button type="submit" :class="buttonClass">Add</button>
            </div>
            <p v-if="availableUsers.length === 0" class="text-sm text-text-secondary">
              Everyone is already in this team.
            </p>
            <p v-if="addError" class="text-sm text-red-700">{{ addError }}</p>
            <p v-if="addSuccess" class="text-sm text-green-700">{{ addSuccess }}</p>
          </form>
        </div>
      </section>
    </template>
  </main>
</template>
