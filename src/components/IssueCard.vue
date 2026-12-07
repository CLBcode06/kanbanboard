<script setup lang="ts">
import type { Issue } from '../../server/db/schema/issues'
import type { IssueWithAssignee } from '../api'
import type { Type } from '../../server/db/schema/types'
import { computed } from 'vue'
import { ArrowRightFromLine, OctagonMinus } from 'lucide-vue-next'

const props = defineProps<{
  issue: Issue | IssueWithAssignee
  issueType?: Type | null
  assigneeName?: string | null
  // Names of every issue on the board by ID, for the blocker popovers.
  issueNames?: Map<string, string>
}>()

const emit = defineEmits<{
  edit: [issue: Issue]
}>()

// Linked issue names, falling back to the ID for an issue the board hasn't loaded.
const toNames = (ids: string[] | undefined) =>
  (ids ?? []).map((id) => props.issueNames?.get(id) ?? id)

const blockedByNames = computed(() => toNames(props.issue.blockedByIds))
const blocksNames = computed(() => toNames(props.issue.blocksIds))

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
  if ('assignee' in props.issue && props.issue.assignee) {
    const fullName = `${props.issue.assignee.firstName} ${props.issue.assignee.lastName}`.trim()
    if (fullName) return fullName
  }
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
    <!-- Wraps when tight: icons + due date drop to a second line, lined up on the left. -->
    <div class="relative flex flex-wrap items-center justify-between gap-2">
      <span class="issue-type-badge max-w-full" :class="typeMeta.className" :style="typeBadgeStyle">
        <!-- The badge is inline-flex (board.css), so the text needs its own box to show '…' -->
        <span class="min-w-0 truncate">{{ typeMeta.label }}</span>
      </span>

      <div class="flex shrink-0 items-center gap-1.5">
        <!-- Blocker icons: hover or focus shows which issues -->
        <div
          v-if="blockedByNames.length > 0"
          class="group inline-flex size-[22px] items-center justify-center rounded-md border border-red-300 bg-red-50"
          tabindex="0"
          :aria-label="`Blocked by: ${blockedByNames.join(', ')}`"
        >
          <OctagonMinus class="size-3.5 text-red-600" aria-hidden="true" :stroke-width="1.75" />
          <div
            role="tooltip"
            class="invisible absolute inset-x-0 top-full z-10 mt-1 max-h-[5.5rem] overflow-y-auto rounded-lg border border-stone-200 bg-white p-2 text-xs shadow-lg group-hover:visible group-focus-visible:visible"
          >
            <p class="mb-1 font-semibold text-stone-700">Blocked by</p>
            <ul class="flex min-w-0 flex-col gap-0.5 text-stone-600">
              <li v-for="(name, index) in blockedByNames" :key="index" class="truncate">
                {{ name }}
              </li>
            </ul>
          </div>
        </div>

        <div
          v-if="blocksNames.length > 0"
          class="group inline-flex size-[22px] items-center justify-center rounded-md border border-amber-300 bg-amber-50"
          tabindex="0"
          :aria-label="`Blocks: ${blocksNames.join(', ')}`"
        >
          <ArrowRightFromLine
            class="size-3.5 text-amber-600"
            aria-hidden="true"
            :stroke-width="1.75"
          />
          <div
            role="tooltip"
            class="invisible absolute inset-x-0 top-full z-10 mt-1 max-h-[5.5rem] overflow-y-auto rounded-lg border border-stone-200 bg-white p-2 text-xs shadow-lg group-hover:visible group-focus-visible:visible"
          >
            <p class="mb-1 font-semibold text-stone-700">Blocks</p>
            <ul class="flex min-w-0 flex-col gap-0.5 text-stone-600">
              <li v-for="(name, index) in blocksNames" :key="index" class="truncate">{{ name }}</li>
            </ul>
          </div>
        </div>

        <span v-if="deadlineMeta.label" class="issue-due-pill" :class="deadlineMeta.pillClass">
          <span>{{ deadlineMeta.label }}</span>
        </span>
      </div>
    </div>

    <!-- Middle: Issue Title -->
    <h3 class="mt-3 text-base leading-snug font-bold wrap-anywhere text-text-main">
      {{ issue.name }}
    </h3>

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
