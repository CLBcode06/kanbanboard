<script setup lang="ts">
import { ref } from 'vue'
import { useAnchorLinks, isSafeUrl } from '../components/anchorLinks'

const props = defineProps<{
  projectId: string
}>()

const { sortedLinks, isLoading, error, saveLink } = useAnchorLinks(() => props.projectId)

// Which link is being edited (by id), and the text in the input box
const editingId = ref<string | null>(null)
const draft = ref('')

function startEdit(id: string, current: string) {
  editingId.value = id
  draft.value = current
}

function cancelEdit() {
  editingId.value = null
}

async function submitEdit(id: string) {
  if (await saveLink(id, draft.value)) {
    editingId.value = null
  }
}
</script>

<template>
  <section class="anchor-links mb-4" aria-label="Anchor links">
    <p v-if="isLoading" class="text-xs text-stone-400">Loading links...</p>

    <ul v-else class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <li
        v-for="item in sortedLinks"
        :key="item.id"
        class="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-100/80 px-3 py-2"
      >
        <form
          v-if="editingId === item.id"
          class="flex w-full min-w-0 flex-wrap items-center gap-2"
          @submit.prevent="submitEdit(item.id)"
        >
          <label class="text-sm font-semibold text-stone-900" :for="`anchor-${item.id}`">
            {{ item.title }}
          </label>
          <input
            :id="`anchor-${item.id}`"
            v-model="draft"
            type="url"
            placeholder="https://..."
            class="w-full min-w-0 rounded-md border border-stone-300 bg-white px-2 py-1 text-xs"
          />
          <button type="submit" class="btn !px-2.5 !py-1 text-xs font-semibold">Save</button>
          <button
            type="button"
            class="btn !px-2.5 !py-1 text-xs text-stone-600"
            @click="cancelEdit"
          >
            Cancel
          </button>
        </form>

        <template v-else>
          <a
            v-if="item.link && isSafeUrl(item.link)"
            :href="item.link"
            target="_blank"
            rel="noopener noreferrer"
            class="text-sm font-semibold text-stone-900 hover:underline"
          >
            {{ item.title }}
          </a>
          <span
            v-else
            class="rounded-md border border-dashed border-stone-300 px-2 py-0.5 text-sm text-stone-400"
          >
            {{ item.title }}
          </span>

          <button
            type="button"
            class="btn !px-2 !py-0.5 text-xs text-stone-600 hover:bg-stone-200/50"
            :aria-label="`${item.link ? 'Edit' : 'Add'} ${item.title} link`"
            @click="startEdit(item.id, item.link)"
          >
            {{ item.link ? 'Edit' : 'Add link' }}
          </button>
        </template>
      </li>
    </ul>

    <p v-if="error" class="mt-2 text-xs text-red-600" role="alert">{{ error }}</p>
  </section>
</template>
