<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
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
  <main class="mx-auto max-w-3xl px-4 py-8">
    <RouterLink to="/teams" class="text-sm text-text-secondary hover:text-brand">
      ← Back to my teams
    </RouterLink>

    <p v-if="loading" class="mt-4 text-text-secondary">Loading team…</p>
    <p v-else-if="loadError" class="mt-4 text-red-700">{{ loadError }}</p>

    <template v-else-if="team">
      <header class="mt-4">
        <h1 class="text-2xl font-semibold text-text-main">{{ team.title }}</h1>
        <p class="mt-1 text-text-secondary">{{ team.description }}</p>
      </header>

      <!-- Members (everyone in the team can see this) -->
      <section class="mt-8">
        <h2 class="text-lg font-semibold text-text-main">Members</h2>
        <div class="mt-3 overflow-x-auto rounded-lg border border-border bg-background">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-border bg-page text-text-secondary">
              <tr>
                <th class="px-4 py-2 font-medium">Name</th>
                <th class="px-4 py-2 font-medium">Email</th>
                <th class="px-4 py-2 font-medium">Role</th>
                <th class="px-4 py-2 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="member in team.members"
                :key="member.userId"
                class="border-b border-border last:border-0"
              >
                <td class="px-4 py-2">{{ member.firstName }} {{ member.lastName }}</td>
                <td class="px-4 py-2 text-text-secondary">{{ member.email }}</td>
                <td class="px-4 py-2">{{ ROLE_LABELS[member.role] }}</td>
                <td class="px-4 py-2 text-text-secondary">{{ member.joinedAt.slice(0, 10) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <template v-if="canManage">
        <!-- Edit details (admins and project managers only) -->
        <section class="mt-8 rounded-lg border border-border bg-background p-4">
          <h2 class="text-lg font-semibold text-text-main">Edit team details</h2>
          <form class="mt-3 space-y-3" @submit.prevent="saveDetails">
            <label class="block">
              <span class="text-sm font-medium">Title</span>
              <input
                v-model="title"
                maxlength="100"
                class="mt-1 block w-full rounded-md border border-border px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </label>
            <label class="block">
              <span class="text-sm font-medium">Description</span>
              <textarea
                v-model="description"
                maxlength="500"
                rows="3"
                class="mt-1 block w-full rounded-md border border-border px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-brand"
              ></textarea>
            </label>
            <button
              type="submit"
              class="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"
            >
              Save
            </button>
            <p v-if="editError" class="text-sm text-red-700">{{ editError }}</p>
            <p v-if="editSuccess" class="text-sm text-green-700">{{ editSuccess }}</p>
          </form>
        </section>

        <!-- Add member (admins and project managers only) -->
        <section class="mt-6 rounded-lg border border-border bg-background p-4">
          <h2 class="text-lg font-semibold text-text-main">Add member</h2>
          <form class="mt-3 flex flex-wrap items-end gap-3" @submit.prevent="addMember">
            <label class="block min-w-60 flex-1">
              <span class="text-sm font-medium">User</span>
              <select
                v-model="newMemberId"
                class="mt-1 block w-full rounded-md border border-border px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <option value="" disabled>Choose a user…</option>
                <option v-for="user in availableUsers" :key="user.id" :value="user.id">
                  {{ user.firstName }} {{ user.lastName }} ({{ user.email }})
                </option>
              </select>
            </label>
            <label class="block">
              <span class="text-sm font-medium">Role</span>
              <select
                v-model="newMemberRole"
                class="mt-1 block rounded-md border border-border px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <option v-for="role in roleOptions" :key="role" :value="role">
                  {{ ROLE_LABELS[role] }}
                </option>
              </select>
            </label>
            <button
              type="submit"
              class="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"
            >
              Add
            </button>
          </form>
          <p v-if="availableUsers.length === 0" class="mt-2 text-sm text-text-secondary">
            Everyone is already in this team.
          </p>
          <p v-if="addError" class="mt-2 text-sm text-red-700">{{ addError }}</p>
          <p v-if="addSuccess" class="mt-2 text-sm text-green-700">{{ addSuccess }}</p>
        </section>
      </template>
    </template>
  </main>
</template>
