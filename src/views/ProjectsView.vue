<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api } from '../api'
import { getCurrentUserId } from '../auth'
import type { Project } from '../../server/db/schema'

// Projects belong to a user, so the page is gated behind authentication:
// without a signed-in user we show a sign-in state instead of listing or
// creating projects. The user is resolved from the real session (see
// src/auth.ts) asynchronously on mount.
const userId = ref<string | null>(null)
const authReady = ref(false)

const projects = ref<Project[]>([])
const isLoading = ref(false)
const error = ref('')
const showForm = ref(false)
const newTitle = ref('')
const titleError = ref('')
const isCreating = ref(false)

async function load() {
  if (!userId.value) return
  isLoading.value = true
  error.value = ''
  try {
    projects.value = await api.getProjects()
  } catch (e) {
    handleAuthFailure(e)
    if (userId.value) {
      error.value = (e as Error).message
    }
  } finally {
    isLoading.value = false
  }
}

// The session may have expired between page loads: a 401 from the API means
// the server no longer recognises our session, so return to the sign-in
// state instead of showing stale data or a confusing error.
function handleAuthFailure(e: unknown) {
  if ((e as { status?: number }).status === 401) {
    userId.value = null
    projects.value = []
    error.value = ''
  }
}

function openForm() {
  showForm.value = true
  titleError.value = ''
}

function closeForm() {
  showForm.value = false
  newTitle.value = ''
  titleError.value = ''
}

async function createProject() {
  const title = newTitle.value.trim()
  if (!title) {
    titleError.value = 'Please enter a project title.'
    return
  }
  // Guard against duplicate submissions (the button is disabled as well).
  if (isCreating.value || !userId.value) return

  isCreating.value = true
  titleError.value = ''
  error.value = ''
  try {
    // Ownership comes from the authenticated session on the backend, so the
    // client only sends the name.
    await api.createProject({ name: title })
    newTitle.value = ''
    showForm.value = false
    await load()
  } catch (e) {
    handleAuthFailure(e)
    if (userId.value) {
      error.value = (e as Error).message
    }
  } finally {
    isCreating.value = false
  }
}

onMounted(async () => {
  userId.value = await getCurrentUserId()
  authReady.value = true
  if (userId.value) {
    await load()
  }
})
</script>

<template>
  <main class="mx-auto my-8 w-full max-w-4xl flex-1 space-y-6 px-4">
    <h1 class="text-2xl font-bold">My Projects</h1>

    <!-- Authentication is being resolved (an asynchronous session lookup). -->
    <section v-if="!authReady" class="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <p class="text-sm text-stone-500">Loading…</p>
    </section>

    <!-- No authentication yet: show a sign-in state instead of exposing or
         creating projects with a made-up owner. -->
    <section
      v-else-if="!userId"
      class="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
    >
      <h2 class="font-semibold">Sign in required</h2>
      <p class="mt-1 text-sm text-stone-600">
        Projects belong to a user, so you need to sign in before you can view or create them.
      </p>
      <RouterLink
        to="/login"
        class="mt-4 inline-block rounded-md bg-brand px-4 py-2 text-sm font-medium text-white no-underline transition hover:bg-brand-hover hover:no-underline focus-visible:ring-2 focus-visible:ring-brand"
      >
        Sign in
      </RouterLink>
      <RouterLink
        to="/signUp"
        class="ml-2 inline-block rounded-md px-4 py-2 text-sm font-medium text-brand no-underline transition hover:underline focus-visible:ring-2 focus-visible:ring-brand"
      >
        Create an account
      </RouterLink>
    </section>

    <template v-else>
      <header class="flex flex-wrap items-center justify-between gap-4">
        <button
          v-if="!showForm"
          type="button"
          class="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand"
          @click="openForm"
        >
          Create Project
        </button>
      </header>

      <section v-if="showForm" class="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <h2 class="mb-3 font-semibold">Create a project</h2>
        <form class="flex flex-wrap items-center gap-2" @submit.prevent="createProject">
          <label class="sr-only" for="project-title">Project title</label>
          <input
            id="project-title"
            v-model="newTitle"
            class="min-w-0 flex-1 rounded-md border border-stone-300 px-3 py-1.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            type="text"
            placeholder="Enter a project title"
            required
            :aria-invalid="!!titleError"
            :aria-describedby="titleError ? 'project-title-error' : undefined"
          />
          <button
            type="submit"
            class="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="isCreating"
          >
            {{ isCreating ? 'Creating…' : 'Create' }}
          </button>
          <button
            type="button"
            class="rounded-md px-2 py-2 text-sm text-stone-500 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand"
            @click="closeForm"
          >
            Cancel
          </button>
        </form>
        <p
          v-if="titleError"
          id="project-title-error"
          class="mt-2 text-sm text-red-700"
          role="alert"
        >
          {{ titleError }}
        </p>
      </section>

      <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
        {{ error }}
      </p>

      <p v-if="isLoading && projects.length === 0" class="text-sm text-stone-500">
        Loading projects…
      </p>

      <section v-else-if="!isLoading && projects.length === 0" class="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <h2 class="font-semibold">No projects yet</h2>
        <p class="mt-1 text-sm text-stone-600">
          Create your first project to get a Kanban board with To Do, In Progress, In Review and
          Done columns.
        </p>
        <button
          type="button"
          class="mt-4 rounded-md bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand"
          @click="openForm"
        >
          Create Project
        </button>
      </section>

      <ul v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="project in projects" :key="project.id">
          <RouterLink
            :to="{ name: 'project-board', params: { projectId: project.id } }"
            class="block rounded-xl border border-stone-200 bg-white p-4 shadow-sm outline-none transition hover:border-brand hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand"
          >
            <h2 class="truncate font-semibold text-stone-900">{{ project.name }}</h2>
            <span class="mt-1 inline-block text-sm text-stone-500">Open board →</span>
          </RouterLink>
        </li>
      </ul>
    </template>
  </main>
</template>
