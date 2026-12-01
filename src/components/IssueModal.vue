<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { api } from '../api'
import type { Issue } from '../../server/db/schema/issues'
import type { ColumnWithIssues } from './kanbanBoard'

const props = defineProps<{
  isOpen: boolean
  columns: ColumnWithIssues[]
  defaultColumnId: string
  issue?: Issue | null
}>()

const emit = defineEmits<{
  close: []
  saved: [issue: Issue]
  deleted: [issueId: string]
}>()

const dialogRef = ref<HTMLDialogElement | null>(null)
const isSubmitting = ref(false)
const formError = ref<string | null>(null)
const contextTab = ref<'write' | 'preview'>('write')

const form = reactive({
  name: '',
  description: '',
  context: '',
  columnId: '',
  typeId: 'default-issue-type',
  importanceWeight: 0,
  dueDate: '',
})

const renderedContext = computed(() => {
  if (!form.context.trim()) {
    return '<p class="text-stone-400 italic">Nothing to preview</p>'
  }
  const rawHtml = marked.parse(form.context, { async: false, breaks: true }) as string
  return DOMPurify.sanitize(rawHtml)
})

// Sync modal visibility and pre-fill form whenever opened
watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      formError.value = null
      if (props.issue) {
        // Edit mode
        form.name = props.issue.name
        form.description = props.issue.description
        form.context = props.issue.context
        form.columnId = props.issue.columnId
        form.typeId = props.issue.typeId
        form.importanceWeight = props.issue.importanceWeight
        form.dueDate = props.issue.dueDate ? props.issue.dueDate.slice(0, 10) : ''
      } else {
        // Create mode
        form.name = ''
        form.description = ''
        form.context = ''
        form.columnId = props.defaultColumnId
        form.typeId = 'default-issue-type'
        form.importanceWeight = 0
        form.dueDate = ''
      }
      dialogRef.value?.showModal()
    } else {
      dialogRef.value?.close()
    }
  },
)

const handleSubmit = async () => {
  if (!form.name.trim()) {
    formError.value = 'Issue title is required.'
    return
  }

  isSubmitting.value = true
  formError.value = null

  try {
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      context: form.context.trim(),
      columnId: form.columnId,
      typeId: form.typeId,
      importanceWeight: Number(form.importanceWeight) || 0,
      dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
    }

    const savedIssue = props.issue
      ? await api.updateIssue(props.issue.id, payload)
      : await api.createIssue(payload)

    emit('saved', savedIssue)
    emit('close')
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Failed to save issue'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="m-auto w-full max-w-lg rounded-xl border border-stone-200 bg-white p-6 shadow-xl backdrop:bg-black/50"
    @close="emit('close')"
    @click.self="emit('close')"
  >
    <form class="flex flex-col gap-4" @submit.prevent="handleSubmit">
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-semibold text-stone-900">
          {{ issue ? 'Edit Issue' : 'New Issue' }}
        </h2>
        <button
          type="button"
          class="text-sm text-stone-500 hover:text-stone-800"
          @click="emit('close')"
        >
          ✕
        </button>
      </div>

      <p v-if="formError" class="rounded bg-red-50 p-2 text-xs text-red-700">
        {{ formError }}
      </p>

      <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
        Title *
        <input v-model="form.name" type="text" class="input" placeholder="Issue summary" required />
      </label>

      <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
        Description
        <textarea v-model="form.description" rows="2" class="input" placeholder="Add details..." />
      </label>

      <div class="flex flex-col gap-1 text-xs font-medium text-stone-700">
        <div class="flex items-center justify-between">
          <span>Context (Markdown)</span>
          <div class="flex rounded-md border border-stone-200 bg-stone-100 p-0.5 text-[11px]">
            <button
              type="button"
              class="rounded px-2 py-0.5 transition"
              :class="
                contextTab === 'write'
                  ? 'bg-white font-semibold text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              "
              @click="contextTab = 'write'"
            >
              Write
            </button>
            <button
              type="button"
              class="rounded px-2 py-0.5 transition"
              :class="
                contextTab === 'preview'
                  ? 'bg-white font-semibold text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              "
              @click="contextTab = 'preview'"
            >
              Preview
            </button>
          </div>
        </div>

        <textarea
          v-if="contextTab === 'write'"
          v-model="form.context"
          rows="4"
          class="input font-mono text-xs"
          placeholder="Supports **bold**, *italics*, lists, `code`, and links..."
        />

        <div
          v-else
          class="markdown-preview min-h-[5.5rem] rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm font-normal text-stone-800"
          v-html="renderedContext"
        />
      </div>

      <div class="grid grid-cols-2 gap-3">
        <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
          Column
          <select v-model="form.columnId" class="input">
            <option v-for="col in columns" :key="col.id" :value="col.id">
              {{ col.name }}
            </option>
          </select>

          <select v-model="form.typeId" class="input">
            <option value="default-issue-type">Default</option>
            <option value="bug">Bug</option>
            <option value="feature">Feature</option>
          </select>
        </label>

        
      </div>

      <div class="grid grid-cols-2 gap-3">
        <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
          Priority Weight
          <input v-model.number="form.importanceWeight" type="number" min="0" class="input" />
        </label>

        <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
          Due Date
          <input v-model="form.dueDate" type="date" class="input" />
        </label>
      </div>

      <div class="mt-2 flex items-center justify-end gap-2">
        <button type="button" class="btn bg-stone-200 text-stone-800" @click="emit('close')">
          Cancel
        </button>
        <button type="submit" class="btn" :disabled="isSubmitting">
          {{ isSubmitting ? 'Saving...' : issue ? 'Save Changes' : 'Create Issue' }}
        </button>
      </div>
    </form>
  </dialog>
</template>
