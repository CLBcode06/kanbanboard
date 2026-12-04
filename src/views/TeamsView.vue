<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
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
    <h1 class="text-2xl font-semibold text-text-main">My teams</h1>

    <p v-if="loading" class="mt-4 text-text-secondary">Loading teams…</p>
    <p v-else-if="error" class="mt-4 text-red-700">{{ error }}</p>
    <p v-else-if="teams.length === 0" class="mt-4 text-text-secondary">
      You are not in any teams yet.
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
