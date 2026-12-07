
<script setup lang="ts">
import { ref, watch } from 'vue'
import { api } from '../api.ts'

type ProjectHealth = {
  projectId: string
  projectName: string
  score: number | null
  status: 'healthy' | 'at-risk' | 'critical' | 'not-enough-data'
  totalIssues: number
  completedIssues: number
  overdueIssues: number
  blockedIssues: number
  recentlyCreatedIssues: number
  factors: {
    completion: number
    deadlines: number
    blockers: number
    activity: number
  }
}

const props = defineProps<{
  projectId: string
}>()

const health = ref<ProjectHealth | null>(null)
const isLoading = ref(true)
const error = ref('')

async function fetchHealth() {
  isLoading.value = true
  error.value = ''

  try {
    const response = await fetch(`/api/project-health/${props.projectId}`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token') ?? ''}`,
      },
    })

    if (!response.ok) {
      throw new Error('Could not load project health')
    }

    health.value = await response.json()
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Could not load project health'
  } finally {
    isLoading.value = false
  }
}

watch(
    () => props.projectId,
    fetchHealth,
    { immediate: true },
)

const statusLabel = (status: ProjectHealth['status']) => {
  switch (status) {
    case 'healthy': return 'Healthy'
    case 'at-risk': return 'At Risk'
    case 'critical': return 'Critical'
    default: return 'Not enough data'
  }
}

const statusClass = (status: ProjectHealth['status']) => {
  switch (status) {
    case 'healthy': return 'bg-green-100 text-green-800'
    case 'at-risk': return 'bg-amber-100 text-amber-800'
    case 'critical': return 'bg-red-100 text-red-800'
    default: return 'bg-stone-100 text-stone-600'
  }
}
</script>

<template>
  <section class="mb-4 rounded-xl border border-stone-200 bg-white p-4">
    <div class="mb-3 flex items-center justify-between">
      <h2 class="text-sm font-semibold text-stone-800">
        Project Pulse
      </h2>

      <button
          type="button"
          class="text-xs text-stone-500 underline hover:text-stone-800"
          @click="fetchHealth"
      >
        Refresh
      </button>
    </div>

    <p v-if="isLoading" class="text-sm text-stone-500">
      Calculating project health...
    </p>

    <p v-else-if="error" class="text-sm text-red-600" role="alert">
      {{ error }}
    </p>

    <div v-else-if="health">
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <span
            class="rounded-full px-3 py-1 text-sm font-semibold"
            :class="statusClass(health.status)"
        >
          {{ statusLabel(health.status) }}
        </span>

        <span v-if="health.score !== null" class="text-2xl font-bold text-stone-800">
          {{ health.score }}/100
        </span>

        <span v-else class="text-sm text-stone-500">
          Not enough issues to calculate a score
        </span>
      </div>

      <div v-if="health.score !== null" class="mb-4">
        <div class="h-2 overflow-hidden rounded-full bg-stone-100">
          <div
              class="h-full rounded-full bg-emerald-500 transition-all"
              :style="{ width: `${health.score}%` }"
          />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <p class="text-stone-500">Completed</p>
          <p class="font-semibold text-stone-800">
            {{ health.completedIssues }}/{{ health.totalIssues }}
          </p>
        </div>

        <div>
          <p class="text-stone-500">Overdue</p>
          <p class="font-semibold text-stone-800">
            {{ health.overdueIssues }}
          </p>
        </div>

        <div>
          <p class="text-stone-500">Blocked</p>
          <p class="font-semibold text-stone-800">
            {{ health.blockedIssues }}
          </p>
        </div>

        <div>
          <p class="text-stone-500">Recently created</p>
          <p class="font-semibold text-stone-800">
            {{ health.recentlyCreatedIssues }}
          </p>
        </div>
      </div>

      <div v-if="health.score !== null" class="mt-4 border-t border-stone-100 pt-3">
        <p class="mb-2 text-xs font-semibold text-stone-600">
          Score breakdown
        </p>

        <div class="grid grid-cols-2 gap-2 text-xs text-stone-600 sm:grid-cols-4">
          <p>Completion: {{ health.factors.completion }}/40</p>
          <p>Deadlines: {{ health.factors.deadlines }}/30</p>
          <p>Blockers: {{ health.factors.blockers }}/20</p>
          <p>Activity: {{ health.factors.activity }}/10</p>
        </div>
      </div>
    </div>
  </section>
</template>
