<script setup lang="ts">
import type { Issue } from '../../server/db/schema/issues'
import { computed } from 'vue'


const formatDueDate = (dueDate: string | null) => {
  if (!dueDate) return null
  return new Date(dueDate).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  })
}

const props = defineProps<{
  issue: Issue
  assigneeName?: string | null
}>()

const emit = defineEmits<{
  edit: [issue: Issue]
}>()

const typeMeta = computed(() => {
  const raw = (props.issue.typeId || '').toLowerCase()
  if (raw.includes('bug')) {
    return { label: 'BUG', className: 'issue-type-badge--bug' }
  }
  if (raw.includes('feat')) {
    return { label: 'FEAT', className: 'issue-type-badge--feat' }
  }
  return { label: 'TASK', className: 'issue-type-badge--default' }
})

const deadlineMeta = computed(() => {
  if (!props.issue.dueDate) {
    return {
      label: null,
      urgencyClass: 'issue-card--none',
      pillClass: '',
    }
  }

  const now = new Date()
  const due = new Date(props.issue.dueDate)
  const diffMs = due.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays)
    return {
      label: `Past Due (${overdueDays}d ago)`,
      urgencyClass: 'issue-card--overdue',
      pillClass: 'issue-due-pill--overdue',
    }
  }

  if (diffDays === 0) {
    return {
      label: 'Due Today',
      urgencyClass: 'issue-card--urgent',
      pillClass: 'issue-due-pill--urgent',
    }
  }

  if (diffDays <= 2) {
    return {
      label: `Due in ${diffDays}d`,
      urgencyClass: 'issue-card--urgent',
      pillClass: 'issue-due-pill--urgent',
    }
  }

  if (diffDays <= 7) {
    return {
      label: `Due in ${diffDays}d`,
      urgencyClass: 'issue-card--soon',
      pillClass: 'issue-due-pill--soon',
    }
  }

  return {
    label: `Due in ${diffDays}d`,
    urgencyClass: 'issue-card--normal',
    pillClass: 'issue-due-pill--normal',
  }
})

const displayAssignee = computed(() => {
  if (props.assigneeName?.trim()) return props.assigneeName.trim()
  if (props.issue.assigneeId?.trim()) return props.issue.assigneeId.trim()
  return 'Unassigned'
})

const assigneeInitials = computed(() => {
  if (displayAssignee.value === 'Unassigned') return '?'
  const parts = displayAssignee.value.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return displayAssignee.value.slice(0, 2).toUpperCase()
})
</script>

<template>
  <article
    class="issue-card m-0 flex shrink-0 cursor-pointer flex-col gap-2 p-3 transition hover:shadow-md"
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
