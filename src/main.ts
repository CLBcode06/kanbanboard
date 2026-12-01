
import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './router'

import { api } from './api'
import { sessionToken, setAuth, clearAuth } from './stores/auth'

const app = createApp(App)

app.use(router)
app.mount('#app')

// Restore the logged-in user in the background.
// This no longer blocks the page from rendering.
async function restoreSession() {
    const token = sessionToken.value

    if (!token) return

    try {
        const response = await api.getCurrentUser()
        setAuth(response.user, token)
    } catch {
        clearAuth()
    }
}

void restoreSession()
