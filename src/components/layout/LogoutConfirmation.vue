<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../../api'
import { clearAuth } from '../../stores/auth'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const router = useRouter()

const dialogRef = ref<HTMLDialogElement | null>(null)
const cancelButton = ref<HTMLButtonElement | null>(null)
const isLoggingOut = ref(false)
const errorMessage = ref('')

// The parent owns `open`; the dialog element follows it. Escape, the close
// icon and backdrop clicks all surface as the dialog's native close/cancel
// events, which the parent turns into `open = false`.
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      errorMessage.value = ''
      dialogRef.value?.showModal()
      // Safe default focus target while the user decides.
      void nextTick(() => cancelButton.value?.focus())
    } else {
      dialogRef.value?.close()
    }
  },
)

// The real logout: invalidate the session server-side, clear the local
// session, then land on the Login page. The dialog stays open and shows the
// error if the request fails.
async function confirmLogout() {
  if (isLoggingOut.value) return

  isLoggingOut.value = true
  errorMessage.value = ''

  try {
    await api.logout()
    clearAuth()
    emit('close')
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
  <dialog
    ref="dialogRef"
    aria-labelledby="logout-confirmation-title"
    class="m-auto w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-lg backdrop:bg-black/50"
    @close="emit('close')"
    @cancel.prevent="emit('close')"
    @click.self="emit('close')"
  >
    <div class="flex items-center justify-between gap-4">
      <h2 id="logout-confirmation-title" class="text-lg font-semibold text-text-main">
        Confirm Log Out
      </h2>
      <button
        type="button"
        aria-label="Close"
        class="rounded-md px-2 py-1 text-sm text-text-secondary outline-none transition-colors hover:text-text-main focus-visible:ring-2 focus-visible:ring-brand"
        @click="emit('close')"
      >
        ✕
      </button>
    </div>

    <p class="mt-2 text-sm text-text-secondary">Are you sure you want to log out?</p>

    <p v-if="errorMessage" role="alert" class="mt-3 text-sm text-red-700">
      {{ errorMessage }}
    </p>

    <div class="mt-5 flex justify-end gap-2">
      <button
        ref="cancelButton"
        type="button"
        class="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-text-main transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        :disabled="isLoggingOut"
        @click="emit('close')"
      >
        Cancel
      </button>

      <button
        type="button"
        class="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        :disabled="isLoggingOut"
        @click="confirmLogout"
      >
        {{ isLoggingOut ? 'Logging out…' : 'Log Out' }}
      </button>
    </div>
  </dialog>
</template>
