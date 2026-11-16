
<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

import SignUp from './views/signUp.vue'
import TermsOfServices from './views/termsOfServices.vue'
import PrivacyPolicy from './views/privacyPolicy.vue'
import Test from './views/test.vue'

// Determine which page to display.
const currentPage = ref(getPageFromPath(window.location.pathname))

// Convert the URL into a page name.
function getPageFromPath(path: string): string {
  if (path === '/terms') return 'terms'
  if (path === '/privacy') return 'privacy'
  if (path === '/test') return 'test'

  return 'signup'
}

// Navigate between pages without reloading.
function navigateTo(path: string) {
  window.history.pushState({}, '', path)

  updatePage()

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  })
}

// Update the displayed page.
function updatePage() {
  currentPage.value = getPageFromPath(window.location.pathname)
}

// Handle browser back and forward buttons.
function handlePopState() {
  updatePage()
}

// Register browser event listener.
onMounted(() => {
  window.addEventListener('popstate', handlePopState)
})

// Clean up browser event listener.
onUnmounted(() => {
  window.removeEventListener('popstate', handlePopState)
})
</script>

<template>
  <SignUp
      v-if="currentPage === 'signup'"
      @navigate="navigateTo"
  />

  <TermsOfServices
      v-else-if="currentPage === 'terms'"
      @navigate="navigateTo"
  />

  <PrivacyPolicy
      v-else-if="currentPage === 'privacy'"
      @navigate="navigateTo"
  />

  <Test
      v-else-if="currentPage === 'test'"
      @navigate="navigateTo"
  />
</template>
