<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../../api'
import { clearAuth } from '../../stores/auth'

defineProps<{
  menuId: string
}>()

const router = useRouter()

const root = ref<HTMLDivElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const confirmButton = ref<HTMLButtonElement | null>(null)

const open = ref(false)
const isLoggingOut = ref(false)
const errorMessage = ref('')

function toggle() {
  if (open.value) {
    closeAndRefocus()
    return
  }

  open.value = true
  errorMessage.value = ''
  // Move focus into the menu so keyboard users land on the action.
  void nextTick(() => confirmButton.value?.focus())
}

function closeAndRefocus() {
  open.value = false
  trigger.value?.focus()
}

// Clicking anywhere outside the dropdown closes it.
function handleDocumentClick(event: MouseEvent) {
  if (open.value && root.value && !root.value.contains(event.target as Node)) {
    closeAndRefocus()
  }
}

watch(open, (isOpen) => {
  if (isOpen) {
    document.addEventListener('click', handleDocumentClick)
  } else {
    document.removeEventListener('click', handleDocumentClick)
  }
})

onBeforeUnmount(() => document.removeEventListener('click', handleDocumentClick))

// The real logout: invalidate the session server-side, clear the local
// session, then land on the Login page. The dropdown stays open and shows
// the error if the request fails.
async function confirmLogout() {
  if (isLoggingOut.value) return

  isLoggingOut.value = true
  errorMessage.value = ''

  try {
    await api.logout()
    clearAuth()
    open.value = false
    await router.push('/login')
  } catch (err) {
    errorMessage.value =
      err instanceof Error ? err.message : 'Failed to log out. Please try again.'
  } finally {
    isLoggingOut.value = false
  }
}
</script>

<template>
  <div ref="root" class="relative">
    <button
      ref="trigger"
      type="button"
      class="w-full rounded-md px-3 py-2 text-left text-sm font-medium text-gray-300 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-brand md:w-auto"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="menuId"
      @click="toggle"
      @keydown.esc="closeAndRefocus"
    >
      Log Out
    </button>

    <div
      v-if="open"
      :id="menuId"
      role="menu"
      aria-label="Log out options"
      class="absolute right-0 top-full z-50 mt-1 w-48 rounded-lg border border-white/10 bg-gray-800 p-1.5 shadow-lg shadow-black/30"
      @keydown.esc="closeAndRefocus"
    >
      <p v-if="errorMessage" role="alert" class="px-2.5 py-1.5 text-xs text-red-300">
        {{ errorMessage }}
      </p>

      <button
        ref="confirmButton"
        type="button"
        role="menuitem"
        class="flex w-full items-center gap-2 rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white outline-none transition-colors hover:bg-red-500 focus-visible:ring-2 focus-visible:ring-red-400 disabled:cursor-not-allowed disabled:opacity-60"
        :disabled="isLoggingOut"
        @click="confirmLogout"
      >
        {{ isLoggingOut ? 'Logging out…' : 'Log Out' }}
      </button>
    </div>
  </div>
</template>
