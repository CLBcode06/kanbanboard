import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import PeojectBoard from '@/views/ProjectBoard.vue'

const router = createRouter({
    history: createWebHistory(),
    routes: [
        { path: '/', name: 'home', component: HomeView },

        { path: '/project/:projectId', name: 'projectBoard', component: () => import('../views/ProjectBoard.vue') },

        { path: '/settings', name: 'settings', component: () => import('../views/UserSettingsView.vue') },

        { path: '/signUp', name: 'SignUp', component: () => import('../views/SignUp.vue') },
    ],
})

export default router