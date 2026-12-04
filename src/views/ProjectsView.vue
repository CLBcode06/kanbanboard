<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import { api } from '../api'
import { clearAuth, currentUser, sessionToken } from '../stores/auth'
import type { Project } from '../../server/db/schema'

type AuthStatus = 'restoring' | 'authenticated' | 'anonymous'

// A stored token with no user yet means the session is still being restored
// in the background (see main.ts). Only when neither exists is the visitor
// definitely signed out.
const authStatus = computed<AuthStatus>(() => {
  if (currentUser.value) return 'authenticated'
  if (sessionToken.value) return 'restoring'
  return 'anonymous'
})

// --- Shared button styles (full class names so Tailwind finds them) ---
const primaryButtonClass =
  'rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60'
const secondaryButtonClass =
  'rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-text-main transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60'
const dangerButtonClass =
  'rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60'

// --- Project list ---
const projects = ref<Project[]>([])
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

// --- Create / rename dialog ---
type FormMode = 'create' | 'rename'

const formDialog = ref<HTMLDialogElement | null>(null)
const formMode = ref<FormMode>('create')
const editingProject = ref<Project | null>(null)
const title = ref('')
const formError = ref('')
const isSubmitting = ref(false)
const titleInputEl = ref<HTMLInputElement | null>(null)

function openCreateDialog() {
  formMode.value = 'create'
  editingProject.value = null
  title.value = ''
  formError.value = ''
  formDialog.value?.showModal()
  titleInputEl.value?.focus()
}

function openRenameDialog(project: Project) {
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
      projects.value = projects.value.map((p) => (p.id === updated.id ? updated : p))
    } else {
      const created = await api.createProject({ name })
      projects.value = [...projects.value, created]
    }
    formDialog.value?.close()
    title.value = ''
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Failed to save project'
  } finally {
    isSubmitting.value = false
  }
}

// --- Delete dialog ---
const deleteDialog = ref<HTMLDialogElement | null>(null)
const deletingProject = ref<Project | null>(null)
const deleteError = ref('')
const isDeleting = ref(false)

function openDeleteDialog(project: Project) {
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
          <RouterLink
            :to="`/project/${project.id}`"
            class="rounded-md text-base font-semibold text-text-main outline-none transition-colors hover:text-brand focus-visible:text-brand focus-visible:ring-2 focus-visible:ring-brand"
          >
            {{ project.name }}
          </RouterLink>

          <div class="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              class="rounded-md px-2 py-1 text-xs font-medium text-text-secondary outline-none transition-colors hover:text-brand focus-visible:ring-2 focus-visible:ring-brand"
              :aria-label="`Rename ${project.name}`"
              @click="openRenameDialog(project)"
            >
              Rename
            </button>

            <button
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
  </main>
</template>
