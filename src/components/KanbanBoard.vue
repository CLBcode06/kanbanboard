<script setup lang="ts">
import { onMounted } from 'vue';
import { useKanbanBoard } from '../components/kanbanBoard';

const props = defineProps<{
  projectId: string;
}>();

const { sortedColumns, isLoading, error, fetchColumns } = useKanbanBoard(() => props.projectId);

onMounted(() => {
  fetchColumns();
});

const handleCreateIssue = (columnId: string) => {
  // TODO Implement the logic to create a new issue in the specified column
  console.log(`Creating a new issue in column with ID: ${columnId}`);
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
              <h2>{{ column.name }}</h2>
              <button @click="handleCreateIssue(column.id)">+</button>
            </header>
        </div>
      </div>
    </div>
  </div>
</template>