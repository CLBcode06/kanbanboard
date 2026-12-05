<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '@/api.ts'
import { currentUser } from '@/stores/auth'
import type { Role, TeamSummary } from '@/../server/db/schema'

const router = useRouter()

// Send logged-out visitors to the login page. This also covers a saved session that
// turns out to be expired: main.ts checks it on start-up and clears currentUser if invalid.
watch(
  currentUser,
  (user) => {
    if (!user) void router.replace('/login')
  },
  { immediate: true },
)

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

// First two letters of the team name, for the avatar circle.
function initials(title: string) {
  return title.trim().slice(0, 2).toUpperCase()
}

const teams = ref<TeamSummary[]>([])
const loading = ref(true)
const error = ref('')

// Same look as the team page's forms.
const inputClass =
  'mt-1 block w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none transition focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30'
const buttonClass =
  'rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2'

// ---- Create team panel ----
const createOpen = ref(false)
const titleInput = ref<HTMLInputElement | null>(null)
const newTitle = ref('')
const newDescription = ref('')
const createError = ref('')
const creating = ref(false)

async function openCreate() {
  newTitle.value = ''
  newDescription.value = ''
  createError.value = ''
  createOpen.value = true
  await nextTick() // wait for the panel to appear before focusing the title box
  titleInput.value?.focus()
}

function closeCreate() {
  createOpen.value = false
  createError.value = ''
}

async function createTeam() {
  createError.value = ''
  if (!newTitle.value.trim() || !newDescription.value.trim()) {
    createError.value = 'Enter a title and a description'
    return
  }
  creating.value = true
  try {
    const team = await api.createTeam({ title: newTitle.value, description: newDescription.value })
    await router.push(`/teams/${team.id}`) // straight to the new team, to add members
  } catch (e) {
    createError.value = (e as Error).message
  } finally {
    creating.value = false
  }
}

onMounted(async () => {
  if (!currentUser.value) return // being redirected to /login
  try {
    teams.value = await api.getTeams()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <main class="mx-auto max-w-2xl px-4 py-10">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-2xl font-semibold text-text-main">My teams</h1>
      <button
        v-if="!createOpen"
        type="button"
        class="rounded-lg border border-brand px-3 py-1.5 text-sm font-medium text-brand transition-colors hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        @click="openCreate"
      >
        + New team
      </button>
    </div>

    <!-- Create team panel -->
    <form
      v-if="createOpen"
      class="mt-6 space-y-4 rounded-xl border border-border bg-background p-5 shadow-sm"
      @submit.prevent="createTeam"
    >
      <h2 class="font-semibold text-text-main">New team</h2>
      <label class="block">
        <span class="text-sm font-medium text-text-main">Title</span>
        <input ref="titleInput" v-model="newTitle" maxlength="100" :class="inputClass" />
      </label>
      <label class="block">
        <span class="text-sm font-medium text-text-main">Description</span>
        <textarea v-model="newDescription" maxlength="500" rows="3" :class="inputClass"></textarea>
      </label>
      <div class="flex items-center justify-end gap-3">
        <p v-if="createError" class="mr-auto text-sm text-red-700">{{ createError }}</p>
        <button
          type="button"
          class="rounded-lg px-3 py-2 text-sm text-text-secondary transition-colors hover:text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          @click="closeCreate"
        >
          Cancel
        </button>
        <button type="submit" :class="buttonClass" :disabled="creating">
          {{ creating ? 'Creating…' : 'Create' }}
        </button>
      </div>
    </form>

    <p v-if="loading" class="mt-4 text-text-secondary">Loading teams…</p>
    <p v-else-if="error" class="mt-4 text-red-700">{{ error }}</p>
    <p v-else-if="teams.length === 0" class="mt-4 text-text-secondary">
      You are not in any teams yet. Create one with <strong>+ New team</strong>.
    </p>

    <ul
      v-else
      class="mt-6 divide-y divide-border overflow-hidden rounded-xl border border-border bg-background shadow-sm"
    >
      <li v-for="team in teams" :key="team.id">
        <RouterLink
          :to="`/teams/${team.id}`"
          class="flex items-center gap-4 px-4 py-3 outline-none transition-colors hover:bg-page focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
        >
          <span
            aria-hidden="true"
            class="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-semibold text-brand"
          >
            {{ initials(team.title) }}
          </span>

          <span class="min-w-0 flex-1">
            <span class="block truncate font-semibold text-text-main">{{ team.title }}</span>
            <span class="block truncate text-sm text-text-secondary">{{ team.description }}</span>
          </span>

          <span
            class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium"
            :class="ROLE_PILL_CLASSES[team.role]"
          >
            {{ ROLE_LABELS[team.role] }}
          </span>

          <span aria-hidden="true" class="shrink-0 text-lg text-text-secondary">›</span>
        </RouterLink>
      </li>
    </ul>
  </main>
</template>
