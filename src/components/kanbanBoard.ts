// src/components/kanbanBoard.ts
import { ref, computed } from 'vue';
import * as api from '../api';

export interface Column {
  id: number;
  title: string;
  position?: number;
}

export function useKanbanBoard() {
  const columns = ref<Column[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  const sortedColumns = computed(() =>
    [...columns.value].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  );

  const fetchColumns = async () => {
    isLoading.value = true;
    error.value = null;
    try {
    //   columns.value = await api.getColumns();
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load columns';
    } finally {
      isLoading.value = false;
    }
  };

  const addColumn = async (title: string) => {
    if (!title.trim()) return;
    try {
    //   const created = await api.createColumn({ title: title.trim() });
    //   columns.value.push(created);
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to add column';
    }
  };

  const renameColumn = async (id: number, title: string) => {
    const col = columns.value.find((c) => c.id === id);
    if (!col || !title.trim()) return;

    const oldTitle = col.title;
    col.title = title.trim();
    try {
    //   await api.updateColumn(id, { title: col.title });
    } catch (err) {
      col.title = oldTitle;
      error.value = err instanceof Error ? err.message : 'Failed to rename column';
    }
  };

  const deleteColumn = async (id: number) => {
    const previous = [...columns.value];
    columns.value = columns.value.filter((c) => c.id !== id);
    try {
    //   await api.deleteColumn(id);
    } catch (err) {
      columns.value = previous;
      error.value = err instanceof Error ? err.message : 'Failed to delete column';
    }
  };

  return {
    sortedColumns,
    isLoading,
    error,
    fetchColumns,
    addColumn,
    renameColumn,
    deleteColumn,
  };
}