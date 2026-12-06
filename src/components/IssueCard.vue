<script setup lang="ts">
import type { Issue } from '../../server/db/schema/issues'
import type { Type } from '../../server/db/schema/types'
import type { IssueWithAssignee } from '../api'
import { computed } from 'vue'

const props = defineProps<{
  issue: IssueWithAssignee
  issueType?: Type | null
  assigneeName?: string | null
}>()

const emit = defineEmits<{
  edit: [issue: Issue]
}>()

const blockedByCount = computed(() => props.issue.blockedByIds?.length ?? 0)
const blocksCount = computed(() => props.issue.blocksIds?.length ?? 0)

const typeMeta = computed(() => {
  const name = props.issueType?.title?.trim() || 'TASK'
  return { label: name.toUpperCase(), className: 'issue-type-badge' }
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

const typeBadgeStyle = computed(() => {
  const rawColor = props.issueType?.colourHex
  if (rawColor === null || rawColor === undefined) return undefined

  const hex =
    typeof rawColor === 'number' ? `#${rawColor.toString(16).padStart(6, '0')}` : String(rawColor)

  return {
    borderColor: hex,
    color: hex,
    backgroundColor: `color-mix(in srgb, ${hex} 12%, transparent)`,
  }
})
</script>

<template>
  <article
    class="issue-card m-0 flex shrink-0 cursor-pointer flex-col gap-2 p-3 transition hover:shadow-md"
    :class="deadlineMeta.urgencyClass"
    @click="emit('edit', issue)"
  >
    <div class="flex items-center justify-between gap-2">
      <span class="issue-type-badge" :class="typeMeta.className" :style="typeBadgeStyle">
        {{ typeMeta.label }}
      </span>

      <span v-if="deadlineMeta.label" class="issue-due-pill" :class="deadlineMeta.pillClass">
        <span>{{ deadlineMeta.label }}</span>
      </span>
    </div>

    <!-- Middle: Issue Title -->
    <h3 class="mt-3 text-base font-bold leading-snug text-text-main">
      {{ issue.name }}
    </h3>

    <!-- Blocker links, only shown when there are any -->
    <div v-if="blockedByCount > 0 || blocksCount > 0" class="flex flex-wrap gap-1.5">
      <span
        v-if="blockedByCount > 0"
        class="rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700"
        :title="`Blocked by ${blockedByCount} issue${blockedByCount === 1 ? '' : 's'}`"
      >
        ⛔ Blocked by {{ blockedByCount }}
      </span>
      <span
        v-if="blocksCount > 0"
        class="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600"
        :title="`Blocks ${blocksCount} issue${blocksCount === 1 ? '' : 's'}`"
      >
        → Blocks {{ blocksCount }}
      </span>
    </div>

    <!-- Footer: Assignee Avatar + Name -->
    <div class="border-border mt-3.5 flex items-center gap-2.5 border-t pt-3">
      <span
        class="issue-avatar"
        :class="{ 'issue-avatar--unassigned': displayAssignee === 'Unassigned' }"
      >
        {{ assigneeInitials }}
      </span>
      <span
        class="truncate text-xs font-medium"
        :class="
          displayAssignee === 'Unassigned' ? 'text-text-secondary italic' : 'text-text-secondary'
        "
      >
        {{ displayAssignee }}
      </span>
    </div>
  </article>
</template>

<style scoped>

.issue-card:focus {
  border: var(--color-brand-hover) solid 3px;
}

</style>
