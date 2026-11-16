
<script setup lang="ts">
const emit = defineEmits<{
  navigate: [path: string]
}>()
</script>

<template>
  <main class="min-h-screen flex flex-col items-center justify-center gap-4 bg-page p-6">
    <h1 class="text-3xl font-bold text-text-main">
      Signup successful!
    </h1>

    <p class="text-text-secondary">
      You have successfully created your account.
    </p>

    <button
        class="rounded-lg bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-hover"
        @click="emit('navigate', '/')"
    >
      Return to signup
    </button>
  </main>
</template>
