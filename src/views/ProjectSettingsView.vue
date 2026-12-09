<script setup lang="ts">
import ProjectSettingsPanel from '@/components/ProjectSettingsPanel.vue'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const projectId = computed(() => {
  const param = route.params.projectId
  return Array.isArray(param) ? (param[0] ?? '') : (param ?? '')
})
</script>

<template>
  <ProjectSettingsPanel :project-id="projectId" />
</template>
