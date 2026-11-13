<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useKanbanBoard } from './components/kanbanBoard';

const { sortedColumns, isLoading, error, fetchColumns, addColumn, deleteColumn } = useKanbanBoard();
const newColumnTitle = ref('');

onMounted(() => {
  fetchColumns();
});

const handleCreateColumn = async () => {
  if (!newColumnTitle.value.trim()) return;
  await addColumn(newColumnTitle.value);
  newColumnTitle.value = '';
};

</script>