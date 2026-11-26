import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import Login from '../views/Login.vue'
import KanbanBoard from '@/components/KanbanBoard.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },

    {
      path: '/settings',
      name: 'settings',
      component: () => import('../views/UserSettingsView.vue'),
    },

    { path: '/signUp', name: 'SignUp', component: () => import('../views/SignUp.vue') },

    { path: '/login', name: 'Login', component: Login },

    { path: '/projects', name: 'projects', component: () => import('../views/ProjectsView.vue') },

    // One Kanban board per project. KanbanBoard declares a `projectId` prop,
    // so `props: true` passes the route param straight to the component.
    { path: '/projects/:projectId', name: 'project-board', component: KanbanBoard, props: true },

    {
      path: '/terms',
      name: 'TermsOfService',
      component: () => import('../views/TermsOfServices.vue'),
    },

    {
      path: '/privacy',
      name: 'PrivacyPolicy',
      component: () => import('../views/PrivacyPolicy.vue'),
    },
  ],
})

export default router
