<script setup lang="ts">
import { useKanbanBoard } from '../components/kanbanBoard'
import IssueModal from '../components/IssueModal.vue'
import { ref } from 'vue'
import type { Issue } from '../../server/db/schema/issues'
import IssueCard from './IssueCard.vue'
import AnchorLinks from './AnchorLinks.vue'
import '../assets/css/board.css'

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
  projectAssignees,
  isLoading,
  error,
  fetchBoard,
  project,
} = useKanbanBoard(() => props.projectId)

const isModalOpen = ref(false)
const activeColumnId = ref('')
const editingIssue = ref<Issue | null>(null)

const openCreateModal = (columnId: string) => {
  editingIssue.value = null
  activeColumnId.value = columnId || sortedColumns.value[0]?.id || ''
  isModalOpen.value = true
}

const openEditModal = (issue: Issue) => {
  editingIssue.value = issue
  activeColumnId.value = issue.columnId
  isModalOpen.value = true
}
</script>
<template>
  <div class="kanban-board">
    <div class="board-container">
      <div v-if="isLoading">Loading...</div>
      <div v-else-if="error">{{ error }}</div>
      <div v-else>
        <h1 class="board-title mb-4 text-xl font-bold">
          {{ project?.name ?? 'Untitled Project' }}
        </h1>

        <header class="board-header mb-4 flex items-center justify-between">
          <AnchorLinks :project-id="projectId" />
        <div class="flex items-center gap-2">
          <input
            v-model="searchQuery"
            type="search"
            class="w-56 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm
              placeholder:text-stone-400 focus:border-stone-400 focus:outline-none"
            placeholder="Search issues or assignees"
            aria-label="Search issues"
          />
            <button
              class="btn-board-primary !px-2.5 !py-1 text-xs font-semibold text-stone-600 hover:bg-stone-200/50"
              title="add_issue"
              @click="openCreateModal('')"
            >
              New Issue +
            </button>
        </div>
        </header>
        <div
          class="columns grid grid-flow-col auto-cols-[calc((100%-3rem)/4)] gap-4 overflow-x-auto pb-4"
        >
          <div
            v-for="column in displayColumns"
            :key="column.id"
            class="flex min-h-[75vh] flex-col rounded-xl border border-stone-200 bg-stone-100/80 p-3.5"
          >
            <header class="column-header mb-3 flex items-center justify-between">
              <h2 class="column-title text-sm font-semibold">{{ column.name }}</h2>
              <button
                class="btn-column-add !px-2.5 !py-1 text-xs font-semibold text-stone-600 hover:bg-stone-200/50"
                title="add_issue"
                @click="openCreateModal(column.id)"
              >
                +
              </button>
            </header>

            <div class="flex min-h-0 flex-1 flex-col justify-start gap-2.5 overflow-y-auto p-1">
              <IssueCard
                v-for="issue in column.issues ?? []"
                :key="issue.id"
                :issue="issue"
                :issue-type="types.find((t) => t.id === issue.typeId) ?? null"
                :class="[
                  'issue-card flex-shrink-0',
                  isSearchActive && searchMatchIds.has(issue.id)
                    ? 'outline outline-2 outline-amber-400'
                    : '',
                  isSearchActive && !searchMatchIds.has(issue.id) ? 'opacity-40 saturate-50' : '',
                ]"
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
      @close="isModalOpen = false"
      @saved="fetchBoard"
    />
  </div>
</template>
<style>
@import '../assets/css/board.css';
</style>
