<script setup lang="ts">
import { computed } from 'vue'
import { X } from 'lucide-vue-next'

export type IssueLinkOption = {
  id: string
  name: string
}

const props = defineProps<{
  label: string
  options: IssueLinkOption[]
  disabled?: boolean
}>()

// The IDs of the selected issues.
const selectedIds = defineModel<string[]>({ required: true })

// Selected issues in the order they were picked. An ID with no matching option
// (e.g. an issue the board hasn't loaded) still shows, by its ID.
const selected = computed(() =>
  selectedIds.value.map(
    (id) => props.options.find((option) => option.id === id) ?? { id, name: id },
  ),
)

const available = computed(() =>
  props.options.filter((option) => !selectedIds.value.includes(option.id)),
)

const add = (event: Event) => {
  const select = event.target as HTMLSelectElement
  if (select.value) selectedIds.value = [...selectedIds.value, select.value]
  select.value = ''
}

const remove = (id: string) => {
  selectedIds.value = selectedIds.value.filter((selectedId) => selectedId !== id)
}
</script>

<template>
  <div class="flex flex-col gap-1 text-xs font-medium text-stone-700">
    <span>{{ label }}</span>

    <ul v-if="selected.length > 0" class="flex flex-wrap gap-1.5" :aria-label="label">
      <li
        v-for="issue in selected"
        :key="issue.id"
        class="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[11px] text-stone-800"
      >
        <span>{{ issue.name }}</span>
        <button
          v-if="!disabled"
          type="button"
          class="inline-flex text-stone-500 hover:text-stone-900"
          :aria-label="`Remove ${issue.name}`"
          @click="remove(issue.id)"
        >
          <X class="size-3" aria-hidden="true" :stroke-width="2" />
        </button>
      </li>
    </ul>
    <p v-else-if="disabled" class="text-[11px] font-normal text-stone-400 italic">None</p>

    <select
      v-if="!disabled"
      class="input"
      :aria-label="`Add issue to ${label}`"
      :disabled="available.length === 0"
      @change="add"
    >
      <option value="">{{ available.length === 0 ? 'No issues to add' : 'Add issue...' }}</option>
      <option v-for="option in available" :key="option.id" :value="option.id">
        {{ option.name }}
      </option>
    </select>
  </div>
</template>
