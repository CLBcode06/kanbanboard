<script setup lang="ts">
defineProps<{
  title: string
  subtitle: string
  footerText: string
  footerLinkText: string
  footerLink: string
}>()

const emit = defineEmits<{
  navigate: [path: string]
}>()
</script>

<template>
  <div class="signup-page min-h-screen bg-gray-50 flex flex-col">

    <!-- Authentication Content -->
    <main class="flex-1 flex items-center justify-center px-4 py-12">

      <section class="w-full max-w-md">

        <!-- Heading -->
        <div class="text-center mb-8">
          <h1 class="text-3xl font-bold text-gray-900">
            {{ title }}
          </h1>

          <p class="mt-2 text-sm text-gray-600">
            {{ subtitle }}
          </p>
        </div>

        <!-- Page Content -->
        <div class="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <slot />
        </div>

        <!-- Footer -->
        <div class="text-center mt-6 text-sm text-gray-600">
          {{ footerText }}

          <button
              type="button"
              class="font-semibold text-blue-600 hover:text-blue-700 ml-1"
              @click="emit('navigate', footerLink)"
          >
            {{ footerLinkText }}
          </button>
        </div>

      </section>

    </main>

  </div>
</template>
