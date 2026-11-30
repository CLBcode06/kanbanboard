<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '@/api.ts'
import type { Role, TeamSummary } from '@/../server/db/schema'

// TODO: get userId from session (hard-coded to Ann, an admin in the local dev database)
const userId = '81d792d0-899f-418d-8674-44979247bdad'

// Readable names for the role values stored in the database.
const ROLE_LABELS: Record<Role, string> = {
  developer: 'Developer',
  senior_developer: 'Senior developer',
  project_manager: 'Project manager',
  admin: 'Admin',
}

const teams = ref<TeamSummary[]>([])
const loading = ref(true)
const error = ref('')

onMounted(async () => {
  try {
    teams.value = await api.getTeams(userId)
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8">
    <h1 class="text-2xl font-semibold text-text-main">My teams</h1>

    <p v-if="loading" class="mt-4 text-text-secondary">Loading teams…</p>
    <p v-else-if="error" class="mt-4 text-red-700">{{ error }}</p>
    <p v-else-if="teams.length === 0" class="mt-4 text-text-secondary">
      You are not in any teams yet.
    </p>

    <ul v-else class="mt-6 space-y-3">
      <li v-for="team in teams" :key="team.id">
        <RouterLink
          :to="`/teams/${team.id}`"
          class="block rounded-lg border border-border bg-background p-4 outline-none transition-colors hover:border-brand focus-visible:ring-2 focus-visible:ring-brand"
        >
          <div class="flex items-center justify-between gap-4">
            <h2 class="font-semibold text-text-main">{{ team.title }}</h2>
            <span class="shrink-0 rounded-full bg-page px-2.5 py-0.5 text-xs text-text-secondary">
              {{ ROLE_LABELS[team.role] }}
            </span>
          </div>
          <p class="mt-1 text-sm text-text-secondary">{{ team.description }}</p>
        </RouterLink>
      </li>
    </ul>
  </main>
</template>
