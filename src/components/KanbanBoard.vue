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

      <div class="columns grid grid-flow-col auto-cols-[calc((100%-3rem)/4)] gap-4 overflow-x-auto pb-4">
        <div
          v-for="column in sortedColumns"
          :key="column.id"
          class="flex min-h-[75vh] flex-col rounded-xl border border-stone-200 bg-stone-100/80 p-3.5"
        >
          <header class="flex items-center justify-between">
            <h2 class="text-sm font-semibold">{{ column.name }}</h2>
            <button
              class="btn !px-2.5 !py-1 text-xs"
              title="add_issue"
            >
              <!-- @click="addIssue(column.id)" implement later  --> 
              +
            </button>
          </header>

          <div class="flex flex-1 flex-col gap-2.5 overflow-y-auto">
            <article
              v-for="issue in column.issues ?? []"
              :key="issue.id"
              class="card flex flex-col gap-2 p-3 transition hover:shadow-md"
            >
              <h3 class="text-sm font-semibold">{{ issue.name }}</h3>
              <p class="text-xs text-stone-600">{{ issue.description }}</p>
            </article>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
