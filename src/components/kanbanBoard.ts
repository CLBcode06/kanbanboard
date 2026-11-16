// src/components/kanbanBoard.ts
import { ref, computed, toValue, watch } from 'vue'
import { api } from '../api'
import type { Column } from '../../server/db/schema/columns'
import type { Project } from '../../server/db/schema/projects'

const DEFAULT_COLUMNS: Column[] = [
  { id: 'default-0', name: 'To Do', projectId: '', createdAt: '', position: 0 },
  { id: 'default-1', name: 'In Progress', projectId: '', createdAt: '', position: 1 },
  { id: 'default-2', name: 'In Review', projectId: '', createdAt: '', position: 2 },
  { id: 'default-3', name: 'Done', projectId: '', createdAt: '', position: 3 },
  { id: 'default-4', name: 'Published', projectId: '', createdAt: '', position: 4 },
];

export function useKanbanBoard(projectId: string | (() => string)) {
  const project = ref<Project | null>(null)
  const columns = ref<Column[]>([...DEFAULT_COLUMNS])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const sortedColumns = computed(() =>
    [...columns.value].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
  )

  const fetchColumns = async () => {
    const currentProjectId = toValue(projectId)
    if (!currentProjectId) return

    isLoading.value = true
    error.value = null
    try {
      const data = await api.getProject(currentProjectId)
      project.value = data
      columns.value = data.columns ?? []
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load columns'
    } finally {
      isLoading.value = false
    }
  }

  //   const fetchIssues = async () => {
  //
  //   };

  watch(() => toValue(projectId), fetchColumns, { immediate: true })

  return {
    sortedColumns,
    isLoading,
    error,
    fetchColumns,
    project,
  }
}
