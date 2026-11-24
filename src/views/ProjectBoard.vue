<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import KanbanBoard from '@/components/KanbanBoard.vue'
import AppFooter from '@/components/layout/AppFooter.vue'
import AppNavbar from '@/components/layout/AppNavbar.vue'

const route = useRoute()

// Reads projectId from the URL when routed from the project selection page,
// and falls back to '' (default board) when visited directly without an ID.
// default can be changed to an error message in the future if needed.
const projectId = computed(() => {
  const param = route.params.projectId
  return Array.isArray(param) ? (param[0] ?? '') : (param ?? '')
})
</script>

<template>
    <div class="project-board flex min-h-screen flex-col">
        <AppNavbar />
        <div class="container mx-auto mt-4 flex-1">
            <KanbanBoard :projectId="projectId" />
        </div>
        <AppFooter />
    </div>
</template>