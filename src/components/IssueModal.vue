<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { api } from '../api'
import type { Issue } from '../../server/db/schema/issues'
import type { Type } from '../../server/db/schema/types'
import type { ColumnWithIssues } from './kanbanBoard'

export type AssigneeOption = {
  id: string
  name: string
}

type ImportanceWeight = Issue['importanceWeight']

const IMPORTANCE_OPTIONS: { value: ImportanceWeight; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
]

const props = defineProps<{
  isOpen: boolean
  columns: ColumnWithIssues[]
  issueTypes: Type[]
  assignees?: AssigneeOption[]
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
const isCopied = ref(false)

const toDateTimeLocalValue = (isoString: string | null | undefined): string => {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''

  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const form = reactive({
  name: '',
  description: '',
  context: '',
  columnId: '',
  typeId: 'default-issue-type',
  importanceWeight: 'medium',
  assigneeId: '',
  dueDate: '',
})

const formattedUpdatedAt = computed(() => {
  if (!props.issue?.updatedAt) return null
  const date = new Date(props.issue.updatedAt)
  if (Number.isNaN(date.getTime())) return props.issue.updatedAt
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
})

const renderedContext = computed(() => {
  if (!form.context.trim()) {
    return '<p class="text-stone-400 italic">Nothing to preview</p>'
  }
  const rawHtml = marked.parse(form.context, { async: false, breaks: true }) as string
  return DOMPurify.sanitize(rawHtml)
})

const copyContextMarkdown = async () => {
  if (!form.context) return
  try {
    await navigator.clipboard.writeText(form.context)
    isCopied.value = true
    setTimeout(() => {
      isCopied.value = false
    }, 2000)
  } catch {
    formError.value = 'Failed to copy markdown to clipboard.'
  }
}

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
        form.dueDate = props.issue.dueDate ? form.dueDate = toDateTimeLocalValue(props.issue.dueDate) : ''
      } else {
        // Create mode
        form.name = ''
        form.description = ''
        form.context = ''
        form.columnId = props.defaultColumnId
        form.typeId = 'default-issue-type'
        form.importanceWeight = 'medium'
        form.dueDate = ''
      }
      dialogRef.value?.showModal()
    } else {
      dialogRef.value?.close()
    }
  },
)

const getNextPosition = (columnId: string): number => {
  const targetColumn = props.columns.find((col) => col.id === columnId)
  const existingIssues = targetColumn?.issues ?? []
  if (existingIssues.length === 0) return 0
  return Math.max(...existingIssues.map((i) => i.position ?? 0)) + 1
}

const handleSubmit = async () => {
  if (!form.name.trim()) {
    formError.value = 'Issue title is required.'
    return
  }

  if (!form.typeId) {
    formError.value = 'Please select an issue type.'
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
      importanceWeight: form.importanceWeight as ImportanceWeight,
      dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
      assigneeId: props.issue?.assigneeId ?? null,
    }

    const savedIssue = props.issue
      ? await api.updateIssue(props.issue.id, payload)
      : await api.createIssue({
          ...payload,
          position: getNextPosition(form.columnId),
        })

    emit('saved', savedIssue)
    emit('close')
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Failed to save issue'
  } finally {
    isSubmitting.value = false
  }
}

const handleDelete = async () => {
  if (!props.issue) return

  isSubmitting.value = true
  formError.value = null

  try {
    await api.deleteIssue(props.issue.id)
    emit('deleted', props.issue.id)
    emit('saved', props.issue)
    emit('close')
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Failed to delete issue'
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
        <div>
            <h2 class="text-lg font-semibold text-stone-900">
            {{ issue ? 'Edit Issue' : 'New Issue' }}
            </h2>
            <p v-if="issue && formattedUpdatedAt" class="mt-0.5 text-xs text-stone-500">
            Last updated {{ formattedUpdatedAt }}
          </p>
        </div>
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
              class="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2 py-0.5 text-[11px] font-medium text-stone-700 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
              :disabled="!form.context.trim()"
              title="Copy context as Markdown"
              @click="copyContextMarkdown"
            >
              <span aria-hidden="true">{{ isCopied ? '✓' : '📋' }}</span>
              <span>{{ isCopied ? 'Copied!' : 'Copy Markdown' }}</span>
            </button>
            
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
        </label>

        <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
          Type *
          <select v-model="form.typeId" class="input" required>
            <option v-for="t in issueTypes" :key="t.id" :value="t.id">
              {{ t.title }}
            </option>
          </select>
        </label>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
          Importance
          <select v-model="form.importanceWeight" class="input">
            <option v-for="opt in IMPORTANCE_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </label>

        <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
          Due Date
          <input v-model="form.dueDate" type="datetime-local" class="input" />
        </label>
      </div>

      <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
        Assignee
        <select v-model="form.assigneeId" class="input">
          <option value="">Unassigned</option>
          <option v-for="member in assignees ?? []" :key="member.id" :value="member.id">
            {{ member.name }}
          </option>
        </select>
      </label>

      <div class="mt-2 flex items-center justify-between gap-2">
        <button
          v-if="issue"
          type="button"
          class="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          :disabled="isSubmitting"
          @click="handleDelete"
        >
          Delete
        </button>
        <span v-else />

        <div class="flex items-center gap-2">
          <button type="button" class="btn-board-secondary" @click="emit('close')">
            Cancel
          </button>
          <button type="submit" class="btn-board-primary" :disabled="isSubmitting">
            {{ isSubmitting ? 'Saving...' : issue ? 'Save Changes' : 'Create Issue' }}
          </button>
        </div>
      </div>
    </form>
  </dialog>
</template>
