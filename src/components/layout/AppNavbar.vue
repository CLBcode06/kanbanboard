<script setup lang="ts">
import { computed, ref } from 'vue'

type NavLink = { label: string; href?: string }

// Data-driven navigation. A link without an `href` is intentionally hidden:
// its destination does not exist in the app yet, so we never render dead links.
// Enable one by adding its real href, for example:
//   { label: 'Projects', href: '/projects' }
const navLinks: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'Settings', href: '/settings' },
  { label: 'Teams', href: '/teams' },
  { label: 'Projects', href: '/projects' },
  { label: 'Board' },
  { label: 'Settings' },
]

// Only render links whose destination actually exists.
const renderedLinks = computed(() =>
  navLinks.filter((link): link is NavLink & { href: string } => link.href !== undefined),
)

const menuOpen = ref(false)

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
      </ul>
    </div>
  </header>
</template>
