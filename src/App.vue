<script setup lang="ts">
import KanbanBoard from './components/KanbanBoard.vue';
import AppFooter from './components/layout/AppFooter.vue'
import AppNavbar from './components/layout/AppNavbar.vue'

</script>

<template>
  <AppNavbar />
  <KanbanBoard project-id="" />
  <AppFooter />
</template>
