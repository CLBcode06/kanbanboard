<script setup lang="ts">
import AppFooter from '@/components/layout/AppFooter.vue';
import AppNavbar from '@/components/layout/AppNavbar.vue';

</script>

<template>
    <div class="project-board">
        <AppNavbar />
        <div class="container mx-auto mt-4">
            <KanbanBoard :projectId="projectId" />
        </div>
        <AppFooter />
    </div>
</template>