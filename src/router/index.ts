import { createRouter, createWebHistory } from 'vue-router'
import Login from '../views/LoginView.vue'
import { sessionToken } from '../stores/auth'
// import ProjectBoard from '@/views/ProjectBoard.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    // Projects is the default landing page. It is public; unauthenticated
    // visitors see the page's own sign-in prompt instead of being redirected.
    { path: '/', redirect: '/projects' },

    // The legacy Home page still exists in the codebase (HomeView.vue) but
    // is no longer reachable; it simply redirects to the default page.
    { path: '/home', redirect: '/projects' },

    {
      path: '/projects',
      name: 'projects',
      component: () => import('../views/ProjectsView.vue'),
    },

    {
      path: '/project/:projectId',
      name: 'projectBoard',
      component: () => import('../views/ProjectBoard.vue'),
      meta: { requiresAuth: true },
    },

    {
      path: '/settings',
      name: 'settings',
      component: () => import('../views/UserSettingsView.vue'),
    },
    {
      path: '/project-settings/:projectId',
      name: 'projectSettings',
      component: () => import('../views/ProjectSettingsView.vue'),
    },

    {
      path: '/teams',
      name: 'teams',
      component: () => import('../views/TeamsView.vue'),
      meta: { requiresAuth: true },
    },

    {
      path: '/teams/:teamId',
      name: 'team',
      component: () => import('../views/TeamView.vue'),
      props: true,
      meta: { requiresAuth: true },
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

// Protected pages require an active session; anything else can be viewed.
router.beforeEach((to) => {
    if (to.meta.requiresAuth && !sessionToken.value) {
        return { path: '/login' }
    }
})

export default router
