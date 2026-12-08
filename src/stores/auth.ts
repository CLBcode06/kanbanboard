
import { ref } from 'vue'

export type CurrentUser = {
  id: string
  firstName: string
  lastName: string
  email: string
  createdAt: string
  isSuperAdmin: boolean
}

// Restore previously saved login data when this module loads.
const savedUser = localStorage.getItem('currentUser')
const savedToken = localStorage.getItem('sessionToken')

export const currentUser = ref<CurrentUser | null>(
    savedUser ? JSON.parse(savedUser) as CurrentUser : null,
)

export const sessionToken = ref<string | null>(savedToken)

// Update the logged-in user and session.
export function setAuth(user: CurrentUser, token: string) {
  currentUser.value = user
  sessionToken.value = token

  localStorage.setItem('currentUser', JSON.stringify(user))
  localStorage.setItem('sessionToken', token)
}

// Clear the logged-in user and session.
export function clearAuth() {
  currentUser.value = null
  sessionToken.value = null

  localStorage.removeItem('currentUser')
  localStorage.removeItem('sessionToken')
}
