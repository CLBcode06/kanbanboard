<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import { getCurrentUserId } from '../auth'

type NavLink = { label: string; href?: string }

// Data-driven navigation. A link without an `href` is intentionally hidden:
// its destination does not exist in the app yet, so we never render dead links.
// Enable one by adding its real href, for example:
//   { label: 'Board', href: '/board' }
const navLinks: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'Settings', href: '/settings' },
  { label: 'Projects', href: '/projects' },
  { label: 'Board' },
]

// Only render links whose destination actually exists.
const renderedLinks = computed(() =>
  navLinks.filter((link): link is NavLink & { href: string } => link.href !== undefined),
)

const menuOpen = ref(false)

// Whether a signed-in user exists, and the state of the logout request.
const userId = ref<string | null>(null)
const loggingOut = ref(false)

onMounted(async () => {
  userId.value = await getCurrentUserId()
})

async function logout() {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await api.logout()
  } finally {
    loggingOut.value = false
  }
  userId.value = null
  menuOpen.value = false
  try {
    // Full reload: drops any in-memory state and reflects the signed-out UI.
    window.location.href = '/'
  } catch {
    // Navigation is not implemented in some test environments.
  }
}

const currentPath = window.location.pathname
function isActive(href: string) {
  return href === '/' ? currentPath === '/' : currentPath.startsWith(href)
}
function linkClasses(href: string) {
  return isActive(href)
    ? 'bg-white/10 text-white'
    : 'text-gray-300 hover:bg-white/10 hover:text-white'
}
</script>

<template>
  <header class="sticky top-0 z-50 bg-gray-900 text-white">
    <nav
      aria-label="Main navigation"
      class="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3"
    >
      <a
        href="/"
        class="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900"
      >
        <span
          aria-hidden="true"
          class="grid size-8 shrink-0 place-items-center rounded-lg bg-brand"
        >
          <span class="block size-3.5 rotate-45 rounded-sm border-2 border-white"></span>
        </span>
        <span class="text-lg font-semibold tracking-tight">CM6311</span>
      </a>

      <button
        type="button"
        class="rounded-md p-2 text-gray-300 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-brand md:hidden"
        aria-label="Toggle navigation menu"
        :aria-expanded="menuOpen"
        aria-controls="mobile-menu"
        @click="menuOpen = !menuOpen"
        @keyup.esc="menuOpen = false"
      >
        <svg class="size-5" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M3 5h14M3 10h14M3 15h14"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
          />
        </svg>
      </button>

      <ul class="hidden items-center gap-1 md:flex">
        <li v-for="link in renderedLinks" :key="link.href">
          <a
            :href="link.href"
            class="rounded-md px-3 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand"
            :class="linkClasses(link.href)"
            :aria-current="isActive(link.href) ? 'page' : undefined"
          >
            {{ link.label }}
          </a>
        </li>
      </ul>

      <!-- Signed-in users can end their session from anywhere. -->
      <button
        v-if="userId"
        type="button"
        class="hidden rounded-md px-3 py-2 text-sm font-medium text-gray-300 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50 md:block"
        :disabled="loggingOut"
        @click="logout"
      >
        {{ loggingOut ? 'Logging out…' : 'Log out' }}
      </button>
    </nav>

    <div v-if="menuOpen" id="mobile-menu" class="border-t border-white/10 md:hidden">
      <ul class="space-y-1 px-4 py-3">
        <li v-for="link in renderedLinks" :key="link.href">
          <a
            :href="link.href"
            class="block rounded-md px-3 py-2 text-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-brand"
            :class="linkClasses(link.href)"
            :aria-current="isActive(link.href) ? 'page' : undefined"
            @click="menuOpen = false"
          >
            {{ link.label }}
          </a>
        </li>
        <li v-if="userId">
          <button
            type="button"
            class="block w-full rounded-md px-3 py-2 text-left text-base font-medium text-gray-300 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50"
            :disabled="loggingOut"
            @click="logout"
          >
            {{ loggingOut ? 'Logging out…' : 'Log out' }}
          </button>
        </li>
      </ul>
    </div>
  </header>
</template>
