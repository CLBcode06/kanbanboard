// src/components/kanbanBoard.ts
import { ref, computed, toValue } from 'vue';
import { api } from '../api';
import type { Column } from '../../server/db/schema/columns';


export function useKanbanBoard(projectId: string | (() => string)) {
  const columns = ref<Column[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  const sortedColumns = computed(() =>
    [...columns.value].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  );

  const fetchColumns = async () => {
    const currentProjectId = toValue(projectId);
    if (!currentProjectId) return;

    isLoading.value = true;
    error.value = null;
    try {
      columns.value = await api.getColumns(currentProjectId);
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load columns';
    } finally {
      isLoading.value = false;
    }
  };

  const fetchIssues = async () => {
    const currentColumnId = toValue(projectId);
    if (!currentProjectId) return;

    isLoading.value = true;
    error.value = null;
    try {
      columns.value = await api.getColumns(currentProjectId);
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load columns';
    } finally {
      isLoading.value = false;
    }
  };

  return {
    sortedColumns,
    isLoading,
    error,
    fetchColumns,
  };
}