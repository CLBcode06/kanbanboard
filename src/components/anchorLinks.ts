// src/components/anchorLinks.ts
import { ref, computed, toValue, watch } from 'vue'
import { api } from '../api'
import type { AnchorLink } from '../../server/db/schema/anchorLinks'

// Only web links are allowed, so a saved value can never be a javascript: URL.
export function isSafeUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

export function useAnchorLinks(projectId: string | (() => string)) {
  const links = ref<AnchorLink[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  const sortedLinks = computed(() =>
    [...links.value].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
  )

  const fetchLinks = async () => {
    const currentProjectId = toValue(projectId)
    if (!currentProjectId) return

    isLoading.value = true
    error.value = null
    try {
      links.value = await api.getAnchorLinks(currentProjectId)
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load anchor links'
    } finally {
      isLoading.value = false
    }
  }

  // An empty string clears the link. Returns true if it saved.
  const saveLink = async (id: string, url: string): Promise<boolean> => {
    const trimmed = url.trim()
    if (trimmed !== '' && !isSafeUrl(trimmed)) {
      error.value = 'Links must start with http:// or https://'
      return false
    }

    error.value = null
    try {
      const updated = await api.updateAnchorLink(id, { link: trimmed })
      links.value = links.value.map((l) => (l.id === id ? updated : l))
      return true
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to save link'
      return false
    }
  }

  watch(() => toValue(projectId), fetchLinks, { immediate: true })

  return {
    sortedLinks,
    isLoading,
    error,
    fetchLinks,
    saveLink,
  }
}
