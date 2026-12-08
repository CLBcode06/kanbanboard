<script setup lang="ts">
import { useKanbanBoard } from '../components/kanbanBoard'
import IssueModal from '../components/IssueModal.vue'
import {ref, nextTick, computed} from 'vue'
import type { Issue } from '../../server/db/schema'
import IssueCard from './IssueCard.vue'
import AnchorLinks from './AnchorLinks.vue'
import { PROJECT_PERMISSIONS } from '../../server/services/projectPermissions'
import '../assets/css/board.css'
import { api } from "../api.ts"
import type { IssueWithAssignee } from '../api'

const props = defineProps<{
  projectId: string
}>()

const {
  sortedColumns,
  displayColumns,
  searchQuery,
  isSearchActive,
  searchMatchIds,
  types,
  typesError,
  projectAssignees,
  isLoading,
  error,
  fetchBoard,
  project,
  role,
  canDo,
  settings,
} = useKanbanBoard(() => props.projectId)

const isModalOpen = ref(false)
const activeColumnId = ref('')
const editingIssue = ref<Issue | null>(null)
const draggedIssue = ref<Issue | null>(null)
const dragOverColumnId = ref<string | null>(null)

const openCreateModal = (columnId: string) => {
  if (!canDo(PROJECT_PERMISSIONS.CREATE_ISSUES)) return
  editingIssue.value = null
  activeColumnId.value = columnId || sortedColumns.value[0]?.id || ''
  isModalOpen.value = true
}

const openEditModal = (issue: Issue) => {
  editingIssue.value = issue
  activeColumnId.value = issue.columnId
  isModalOpen.value = true
}

function getAssigneeName(issue: IssueWithAssignee): string | null {
  if (issue.assignee) {
    return `${issue.assignee.firstName} ${issue.assignee.lastName}`.trim()
  }
  if (!issue.assigneeId) return null
  return projectAssignees.value.find((a) => a.id === issue.assigneeId)?.name ?? null
}

const onDragStart = (e: DragEvent, issue: Issue) => {
  draggedIssue.value = issue
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', issue.id) // Firefox won't drag without data set
  }
}

const onDragEnd = () => {
  draggedIssue.value = null
  dragOverColumnId.value = null
}

const isMoving = ref(false)

const moveIssue = async (issue: Issue, columnId: string) => {
  if (issue.columnId === columnId) return

  const from = sortedColumns.value.find((c) => c.id === issue.columnId)
  const to = sortedColumns.value.find((c) => c.id === columnId)
  if (!from || !to) return

  const position = Math.max(-1, ...(to.issues ?? []).map((i) => i.position ?? 0)) + 1

  // Optimistic update (this runs synchronously, before the first await)
  from.issues = (from.issues ?? []).filter((i) => i.id !== issue.id)
  to.issues = [...(to.issues ?? []), { ...issue, columnId, position }]

  isMoving.value = true
  try {
    await api.updateIssue(issue.id, { columnId, position })
  } catch (err) {
    console.error('Failed to move issue:', err)
  } finally {
    await fetchBoard()
    isMoving.value = false
  }
}

const onDrop = async (columnId: string) => {
  const issue = draggedIssue.value
  dragOverColumnId.value = null
  if (issue) await moveIssue(issue, columnId)
}

const focusIssue = async (id: string) => {
  await nextTick()
  document.querySelector<HTMLElement>(`[data-issue-id="${id}"]`)?.focus()
}

const reorderIssue = async (issue: Issue, direction: -1 | 1) => {
  const column = sortedColumns.value.find((c) => c.id === issue.columnId)
  if (!column?.issues) return

  const list = [...column.issues]
  const idx = list.findIndex((i) => i.id === issue.id)
  const newIdx = idx + direction
  if (idx === -1 || newIdx < 0 || newIdx >= list.length) return // already at top/bottom

      ;[list[idx], list[newIdx]] = [list[newIdx], list[idx]]

  // Renumber the whole column so null/duplicate positions get cleaned up too
  const renumbered = list.map((i, index) => ({ ...i, position: index }))
  const changed = renumbered.filter((i, index) => i.position !== list[index].position)

  // Optimistic update (runs before the first await)
  column.issues = renumbered

  isMoving.value = true
  try {
    await Promise.all(changed.map((i) => api.updateIssue(i.id, { position: i.position })))
  } catch (err) {
    console.error('Failed to reorder issue:', err)
  } finally {
    await fetchBoard()
    isMoving.value = false
  }
}

const onCardKeydown = async (e: KeyboardEvent, issue: Issue) => {
  if (!e.altKey || e.target !== e.currentTarget) return
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
  e.preventDefault() // stops browser Back and page scrolling
  if (isMoving.value) return

  let action: Promise<void> | undefined

  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    action = reorderIssue(issue, e.key === 'ArrowUp' ? -1 : 1)
  } else {
    const cols = sortedColumns.value
    const idx = cols.findIndex((c) => c.id === issue.columnId)
    const target = cols[idx + (e.key === 'ArrowRight' ? 1 : -1)]
    if (target) action = moveIssue(issue, target.id)
  }

  if (!action) return
  await focusIssue(issue.id) // after the optimistic update
  await action
  await focusIssue(issue.id) // after fetchBoard re-renders
}

const DUE_COLOUR_VARS: Record<string, string> = {
  overdueColour: '--due-overdue',
  urgentColour: '--due-urgent',
  soonColour: '--due-soon',
  normalColour: '--due-normal',
  noneColour: '--due-none',
}

const dueColourStyle = computed(() => {
  const style: Record<string, string> = {}
  for (const [key, cssVar] of Object.entries(DUE_COLOUR_VARS)) {
    const value = settings.value[key]
    // Only pass through real hex colours; anything else uses the CSS fallback.
    if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) {
      style[cssVar] = value
    }
  }
  return style
})

</script>
<template>
  <div class="kanban-board" :style="dueColourStyle">
    <div class="board-container">
      <div v-if="isLoading">Loading...</div>
      <div v-else-if="error">{{ error }}</div>
      <div v-else>

        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">

          <router-link :to="`/project-settings/${projectId}`" class="btn-settings">Settings</router-link>

          <h1 class="board-title text-xl font-bold">
            {{ project?.name ?? 'Untitled Project' }}
          </h1>

          <div class="flex flex-wrap items-center gap-2">

            <input
              v-model="searchQuery"
              type="search"
              class="w-56 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm
                placeholder:text-stone-400 focus:border-stone-400 focus:outline-none"
              placeholder="Search issues or assignees"
              aria-label="Search issues"
            />
            <button
              v-if="canDo(PROJECT_PERMISSIONS.CREATE_ISSUES)"
              class="btn-board-primary !px-2.5 !py-1 text-xs font-semibold text-stone-600 hover:bg-stone-200/50"
              title="add_issue"
              @click="openCreateModal('')"
            >
              New Issue
            </button>
          </div>
        </div>

        <header class="board-header mb-4 flex items-center justify-between">
          <AnchorLinks :project-id="projectId" />
        </header>

        <!-- Issue types failed to load: creating issues is blocked until they do -->
        <p v-if="typesError" class="mt-2 text-xs text-red-600" role="alert">
          {{ typesError }}
          <button
            type="button"
            class="font-medium underline outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
            @click="fetchBoard"
          >
            Retry
          </button>
        </p>
        <div
          class="columns grid grid-flow-col auto-cols-[calc((100%-3rem)/4)] gap-4 overflow-x-auto pb-4"
        >
          <div
            v-for="column in displayColumns"
            :key="column.id"
            class="flex min-h-[75vh] flex-col rounded-xl border p-3.5 transition-colors"
            :class="dragOverColumnId === column.id
            ? 'border-stone-400 bg-stone-200/80'
            : 'border-stone-200 bg-stone-100/80'"
            @dragover.prevent="dragOverColumnId = column.id"
            @drop.prevent="onDrop(column.id)"
          >
            <header class="column-header mb-3 flex items-center justify-between">
              <h2 class="column-title text-sm font-semibold">{{ column.name }}</h2>
              <button
                v-if="canDo(PROJECT_PERMISSIONS.CREATE_ISSUES)"
                class="btn-column-add !px-2.5 !py-1 text-xs font-semibold text-stone-600 hover:bg-stone-200/50"
                title="add_issue"
                @click="openCreateModal(column.id)"
              >
                +
              </button>
            </header>

            <div class="flex min-h-0 flex-1 flex-col justify-start gap-2.5 overflow-y-auto pr-1">
              <IssueCard
                  v-for="issue in column.issues ?? []"
                  :key="issue.id"
                  :issue="issue"
                  :data-issue-id="issue.id"
                  :issue-type="types.find((t) => t.id === issue.typeId) ?? null"
                  :assignee-name="getAssigneeName(issue)"
                  tabindex="0"
                  aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown"
                  class="issue-card shrink-0 flex flex-col gap-2 p-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
                  :class="[
                    'issue-card flex-shrink-0',
                    {
                      'outline outline-2 outline-amber-400': isSearchActive && searchMatchIds.has(issue.id),
                      'opacity-40 saturate-50': isSearchActive && !searchMatchIds.has(issue.id),
                      'opacity-40': draggedIssue?.id === issue.id,
                    },
                  ]"
                  draggable="true"
                  @dragstart="onDragStart($event, issue)"
                  @dragend="onDragEnd"
                  @keydown="onCardKeydown($event, issue)"
                  @edit="openEditModal"
              />

              <!-- Empty column -->
              <p
                v-if="(column.issues ?? []).length === 0"
                class="column-empty rounded-md border border-dashed border-stone-300 py-6 text-center text-xs text-stone-400"
              >
                No issues
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
    <IssueModal
      :is-open="isModalOpen"
      :columns="sortedColumns"
      :issue-types="types"
      :assignees="projectAssignees"
      :default-column-id="activeColumnId"
      :issue="editingIssue"
      :role="role"
      @close="isModalOpen = false"
      @saved="fetchBoard"
    />
  </div>
</template>
<style>
@import '../assets/css/board.css';
</style>
