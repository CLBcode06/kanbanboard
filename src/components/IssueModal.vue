<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { api, type IssueWithAssignee } from '../api'
import IssueLinkPicker, { type IssueLinkOption } from './IssueLinkPicker.vue'
import type { Issue } from '../../server/db/schema/issues'
import type { Type } from '../../server/db/schema/types'
import type { ColumnWithIssues } from './kanbanBoard'
import type { Role } from '../../server/db/schema/teamMembers'
import { can, PROJECT_PERMISSIONS } from '../../server/services/projectPermissions'

export type AssigneeOption = {
  id: string
  name: string
}

type ImportanceWeight = Issue['importanceWeight']

const props = defineProps<{
  isOpen: boolean
  columns: ColumnWithIssues[]
  issueTypes: Type[]
  assignees?: AssigneeOption[]
  defaultColumnId: string
  issue?: Issue | null
  role?: Role
}>()

const emit = defineEmits<{
  close: []
  saved: [issue: Issue]
  deleted: [issueId: string]
}>()

const IMPORTANCE_OPTIONS: { value: ImportanceWeight; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
]

const TOOL_OPTIONS = [
  { value: 'Not Selected', label: 'Not Selected' },
  { value: 'Gemini', label: 'Gemini' },
  { value: 'Claude', label: 'Claude' },
  { value: 'ChatGPT', label: 'ChatGPT' },
  { value: 'Copilot', label: 'Copilot' },
  { value: 'Multiple', label: 'Multiple' },
  { value: 'Other', label: 'Other' },
]

// What this modal may do with the current user's project role. The backend
// enforces the same rules; these only shape the UI.
const canEditIssue = computed(() => can(props.role, PROJECT_PERMISSIONS.EDIT_ISSUES))
const canDeleteIssue = computed(() => can(props.role, PROJECT_PERMISSIONS.DELETE_ISSUES))
const canAssignIssue = computed(() => can(props.role, PROJECT_PERMISSIONS.ASSIGN_ISSUES))
// Developers may only move an issue: the column (and position) stay editable,
// everything else is locked and the submit payload only contains those fields.
const isDeveloper = computed(() => props.role === 'developer')

const dialogRef = ref<HTMLDialogElement | null>(null)
const isSubmitting = ref(false)
const formError = ref<string | null>(null)
const contextTab = ref<'write' | 'preview'>('write')
const isCopied = ref(false)

function formatIssueAsMarkdown(): string {
  const issueType = props.issueTypes?.find((t) => t.id === form.typeId)?.title ?? 'Task'
  const column =
    props.columns?.find((c) => c.id === form.columnId)?.name ?? ''

  const markdown = [
    `# ${form.name.trim() || 'Untitled Issue'}`,
    '',
    `- **Type:** ${issueType}`,
    column ? `- **Status:** ${column}` : null,
    `- **Priority:** ${form.importanceWeight}`,
    '',
    '## Description',
    form.description.trim() || '_No description provided._',
    '',
    '## Context',
    form.context.trim() || '_No context provided._',
  ].filter((line): line is string => line !== null)

  return markdown.join('\n')
}

async function copyIssueMarkdown() {
  const markdown = formatIssueAsMarkdown()
  await navigator.clipboard.writeText(markdown)
  isCopied.value = true
  setTimeout(() => {
    isCopied.value = false
  }, 2000)
}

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
  typeId: '',
  importanceWeight: 'medium',
  assigneeId: '',
  dueDate: '',
  tool: 'Not Selected',
  blockedByIds: [] as string[],
  blocksIds: [] as string[],
})

// Every issue on the board, for the blocker pickers.
const boardIssues = computed<IssueWithAssignee[]>(() =>
  props.columns.flatMap((col) => col.issues ?? []),
)

// Other issues that can be picked, minus those already in the opposite list:
// A blocking B and B blocking A is a loop the backend rejects.
const linkOptions = (exclude: string[]): IssueLinkOption[] =>
  boardIssues.value
    .filter((i) => i.id !== props.issue?.id && !exclude.includes(i.id))
    .map((i) => ({ id: i.id, name: i.name }))

// An issue's current blocker links, read from the board's copy of it.
const linksFor = (issueId: string) => {
  const boardIssue = boardIssues.value.find((i) => i.id === issueId)
  return {
    blockedByIds: [...(boardIssue?.blockedByIds ?? [])],
    blocksIds: [...(boardIssue?.blocksIds ?? [])],
  }
}

const blockedByOptions = computed(() => linkOptions(form.blocksIds))
const blocksOptions = computed(() => linkOptions(form.blockedByIds))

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
  const rawHtml = marked.parse(form.context, { async: false, breaks: true })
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
        form.tool = props.issue.tool ?? 'Not Selected'
        form.assigneeId = props.issue.assigneeId ?? ''
        form.dueDate = props.issue.dueDate
          ? (form.dueDate = toDateTimeLocalValue(props.issue.dueDate))
          : ''
        Object.assign(form, linksFor(props.issue.id))
      } else {
        // Create mode. The default type is the first real fetched type; if
        // none is available yet the submit validation blocks with an error.
        form.name = ''
        form.description = ''
        form.context = ''
        form.columnId = props.defaultColumnId
        form.typeId = props.issueTypes[0]?.id ?? ''
        form.importanceWeight = 'medium'
        form.tool = 'Not Selected'
        form.assigneeId = ''
        form.dueDate = ''
        form.blockedByIds = []
        form.blocksIds = []
      }
      dialogRef.value?.showModal()
    } else {
      dialogRef.value?.close()
    }
  },
)

// If the types finish loading while the create form is open (and the current
// selection is empty or no longer offered), default to the first real type.
watch(
  () => props.issueTypes,
  (list) => {
    if (!props.issue && !list.some((t) => t.id === form.typeId)) {
      form.typeId = list[0]?.id ?? ''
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
  isSubmitting.value = true
  formError.value = null

  try {
    // Developers may only move an issue: the request contains nothing but the
    // destination column and a position. The backend rejects anything else.
    if (isDeveloper.value && props.issue) {
      const moved = await api.updateIssue(props.issue.id, {
        columnId: form.columnId,
        position:
          form.columnId === props.issue.columnId
            ? props.issue.position
            : getNextPosition(form.columnId),
      })
      emit('saved', moved)
      emit('close')
      return
    }

    if (!form.name.trim()) {
      formError.value = 'Issue title is required.'
      return
    }

    if (!form.typeId) {
      formError.value = 'Please select an issue type.'
      return
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      context: form.context.trim(),
      columnId: form.columnId,
      typeId: form.typeId,
      importanceWeight: form.importanceWeight as ImportanceWeight,
      dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
      assigneeId: form.assigneeId || null,
      blockedByIds: [...form.blockedByIds],
      blocksIds: [...form.blocksIds],
      tool: form.tool as Issue['tool'],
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
  if (!canDeleteIssue.value) return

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
        <input
          v-model="form.name"
          type="text"
          class="input"
          placeholder="Issue summary"
          required
          :disabled="!!issue && !canEditIssue"
        />
      </label>

      <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
        Description
        <textarea
          v-model="form.description"
          rows="2"
          class="input"
          placeholder="Add details..."
          :disabled="!!issue && !canEditIssue"
        />
      </label>

      <div class="flex flex-col gap-1 text-xs font-medium text-stone-700">
        <div class="flex items-center justify-between">
          <span>Context</span>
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
          :disabled="!!issue && !canEditIssue"
        />

        <!-- eslint-disable vue/no-v-html -- renderedContext is sanitised with DOMPurify -->
        <div
          v-else
          class="markdown-preview min-h-[5.5rem] rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm font-normal text-stone-800"
          v-html="renderedContext"
        />
        <!-- eslint-enable vue/no-v-html -->
      </div>

      <!-- AI Tool Dropdown + Copy Issue Markdown Button on the same row -->
      <div class="flex items-end justify-between gap-3">
        <label class="flex flex-1 flex-col gap-1 text-xs font-medium text-stone-700">
          AI Tool
          <select
            v-model="form.tool"
            class="input"
            :disabled="!!issue && !canEditIssue"
          >
            <option v-for="opt in TOOL_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </label>

        <button
          type="button"
          class="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          :disabled="!form.name.trim()"
          title="Copy full issue details as Markdown"
          @click="copyIssueMarkdown"
        >
          <span aria-hidden="true">{{ isCopied ? '✓' : '📋' }}</span>
          <span>{{ isCopied ? 'Copied!' : 'Copy Markdown' }}</span>
        </button>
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
          <select v-model="form.typeId" class="input" required :disabled="!!issue && !canEditIssue">
            <option v-for="t in issueTypes" :key="t.id" :value="t.id">
              {{ t.title }}
            </option>
          </select>
        </label>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
          Importance
          <select
            v-model="form.importanceWeight"
            class="input"
            :disabled="!!issue && !canEditIssue"
          >
            <option v-for="opt in IMPORTANCE_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </label>

        <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
          Due Date
          <input
            v-model="form.dueDate"
            type="datetime-local"
            class="input"
            :disabled="!!issue && !canEditIssue"
          />
        </label>
      </div>

      <label class="flex flex-col gap-1 text-xs font-medium text-stone-700">
        Assignee
        <select v-model="form.assigneeId" class="input" :disabled="!canAssignIssue">
          <option value="">Unassigned</option>
          <option v-for="member in assignees ?? []" :key="member.id" :value="member.id">
            {{ member.name }}
          </option>
        </select>
      </label>

      <div class="grid grid-cols-2 gap-3">
        <IssueLinkPicker
          v-model="form.blockedByIds"
          label="Blocked by"
          :options="blockedByOptions"
          :disabled="!!issue && !canEditIssue"
        />
        <IssueLinkPicker
          v-model="form.blocksIds"
          label="Blocks"
          :options="blocksOptions"
          :disabled="!!issue && !canEditIssue"
        />
      </div>

      <div class="mt-2 flex items-center justify-between gap-2">
        <button
          v-if="issue && canDeleteIssue"
          type="button"
          class="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          :disabled="isSubmitting"
          @click="handleDelete"
        >
          Delete
        </button>
        <span v-else />

        <div class="flex items-center gap-2">
          <button type="button" class="btn-board-secondary" @click="emit('close')">Cancel</button>
          <button type="submit" class="btn-board-primary" :disabled="isSubmitting">
            {{ isSubmitting ? 'Saving...' : issue ? 'Save Changes' : 'Create Issue' }}
          </button>
        </div>
      </div>
    </form>
  </dialog>
</template>
