import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import Login from '../views/Login.vue'
// import ProjectBoard from '@/views/ProjectBoard.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    // Redirect the default application route to Sign Up
    { path: '/', redirect: '/signUp' },

    { path: '/home', name: 'home', component: HomeView },

    {
      path: '/projects',
      name: 'projects',
      component: () => import('../views/ProjectsView.vue'),
    },

    {
      path: '/project/:projectId',
      name: 'projectBoard',
      component: () => import('../views/ProjectBoard.vue'),
    },

    {
      path: '/settings',
      name: 'settings',
      component: () => import('../views/UserSettingsView.vue'),
    },

    { path: '/teams', name: 'teams', component: () => import('../views/TeamsView.vue') },

    {
      path: '/teams/:teamId',
      name: 'team',
      component: () => import('../views/TeamView.vue'),
      props: true,
    },

    { path: '/signUp', name: 'SignUp', component: () => import('../views/SignUp.vue') },

    { path: '/login', name: 'Login', component: Login },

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
