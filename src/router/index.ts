import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import Login from '../views/Login.vue'

const router = createRouter({
    history: createWebHistory(),
    routes: [
        { path: '/', name: 'home', component: HomeView },

        { path: '/settings', name: 'settings', component: () => import('../views/UserSettingsView.vue') },

        { path: '/signUp', name: 'SignUp', component: () => import('../views/SignUp.vue') },

        { path: '/login', name: 'Login', component: Login },
    ],
})

export default router
