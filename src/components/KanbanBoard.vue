<script setup lang="ts">
import { useKanbanBoard } from '../components/kanbanBoard'

const props = defineProps<{
  projectId: string
}>()

const { sortedColumns, isLoading, error, project } = useKanbanBoard(() => props.projectId)

// const handleCreateIssue = (columnId: string) => {
//   // TODO Implement the logic to create a new issue in the specified column
// }
</script>
<template>
  <div class="kanban-board">
    <div v-if="isLoading">Loading...</div>
    <div v-else-if="error">{{ error }}</div>
    <div v-else>
      <h1 class="mb-4 text-xl font-bold">{{ project?.name ?? 'Untitled Project' }}</h1>

      <div class="columns grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="column in sortedColumns"
          :key="column.id"
          class="flex min-h-[75vh] flex-col rounded-xl border border-stone-200 bg-stone-100/80 p-3.5"
        >
          <header>
            <h2 class="text-sm font-semibold">{{ column.name }}</h2>
            <!-- <button
              class="btn !px-2.5 !py-1 text-xs"
              title="add_issue"
              @click="handleCreateIssue(column.id)"
            >
              +
            </button> -->
          </header>

          <!-- <div class="issues mt-2" v-for="issue in issues.filter(i => i.columnId === column.id)"> -->
          <!-- Render issues here -->
          <!-- </div> -->
        </div>
      </div>
    </div>
  </div>
</template>
