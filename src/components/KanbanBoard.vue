<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useKanbanBoard } from './components/kanbanBoard.ts';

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
<template>
  <div class="kanban-board">
    <div v-if="isLoading">Loading...</div>
    <div v-else-if="error">{{ error }}</div>
    <div v-else>
      <div class="columns">
        <div v-for="column in sortedColumns" :key="column.id" class="column">
            <header>
              <h2>{{ column.title }}</h2>
              <button @click="handleCreateIssue(column.id)">+</button>
            </header>
        </div>
      </div>
    </div>
  </div>
</template>