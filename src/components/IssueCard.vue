<script setup lang="ts">
import type { Issue } from '../../server/db/schema/issues'

defineProps<{
  issue: Issue
}>()

const emit = defineEmits<{
  edit: [issue: Issue]
}>()

const formatDueDate = (dueDate: string | null) => {
  if (!dueDate) return null
  return new Date(dueDate).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  })
}
</script>

<template>
  <article
    class="card m-0 flex shrink-0 cursor-pointer flex-col gap-2 p-3 transition hover:shadow-md"
    @click="emit('edit', issue)"
  >
    <div class="flex items-start justify-between gap-2">
      <h3 class="text-sm font-medium text-stone-900">
        {{ issue.name }}
      </h3>
    </div>

    <p v-if="issue.description" class="line-clamp-2 text-xs text-stone-600">
      {{ issue.description }}
    </p>

    <div
      v-if="issue.dueDate"
      class="mt-1 flex items-center justify-between gap-2 text-xs text-stone-500"
    >
      <time v-if="issue.dueDate" :datetime="issue.dueDate" class="shrink-0 font-medium">
        {{ formatDueDate(issue.dueDate) }}
      </time>
    </div>
  </article>
</template>

<style scoped>

.card:focus {
  border: var(--color-brand-hover) solid 3px;
}

</style>
