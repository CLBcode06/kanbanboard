<script setup lang="ts">
import { useKanbanBoard } from '../components/kanbanBoard'

const props = defineProps<{
  projectId: string
}>()

const { sortedColumns, isLoading, error, project } = useKanbanBoard(() => props.projectId)


</script>
<template>
  <div class="kanban-board">
    <div v-if="isLoading">Loading...</div>
    <div v-else-if="error">{{ error }}</div>
    <div v-else>
      <header class="flex items-center justify-between">
      <h1 class="mb-4 text-xl font-bold">{{ project?.name ?? 'Untitled Project' }}</h1>
        <button
              class="btn !px-2.5 !py-1 text-xs font-semibold text-stone-600 hover:bg-stone-200/50"
              title="add_issue"
            >
              <!-- @click="addIssue()" implement later  --> 
              New Issue +
          </button>
      </header>
      <div class="columns grid grid-flow-col auto-cols-[calc((100%-3rem)/4)] gap-4 overflow-x-auto pb-4">
        <div
          v-for="column in sortedColumns"
          :key="column.id"
          class="flex min-h-[75vh] flex-col rounded-xl border border-stone-200 bg-stone-100/80 p-3.5"
        >
          <header class="flex items-center justify-between">
            <h2 class="text-sm font-semibold">{{ column.name }}</h2>
            <button
              class="btn !px-2.5 !py-1 text-xs font-semibold text-stone-600 hover:bg-stone-200/50"
              title="add_issue"
            >
              <!-- @click="addIssue(column.id)" implement later  --> 
              +
            </button>
          </header>

          <div class="flex min-h-0 flex-1 flex-col justify-start gap-2.5 overflow-y-auto pr-1">
            <article
              v-for="issue in column.issues ?? []"
              :key="issue.id"
              class="issue-card shrink-0 flex flex-col gap-2 p-3"
            >
              <h3 class="text-sm font-medium text-stone-900">
                {{ issue.name }}
              </h3>
              <p v-if="issue.description" class="line-clamp-2 text-xs text-stone-600">
                {{ issue.description }}
              </p>
            </article>

            <!-- Empty column -->
            <p
              v-if="(column.issues ?? []).length === 0"
              class="rounded-md border border-dashed border-stone-300 py-6 text-center text-xs text-stone-400"
            >
              No issues
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
