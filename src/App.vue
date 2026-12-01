<script setup lang="ts">
import KanbanBoard from './components/KanbanBoard.vue'
import AppFooter from './components/layout/AppFooter.vue'
import AppNavbar from './components/layout/AppNavbar.vue'

import { provide, watch } from 'vue'
import { currentUser } from './stores/auth'

provide('currentUser', currentUser)

watch(
  currentUser,
  (user) => {
    console.log('Logged-in user:', user)
    console.log('User ID:', user?.id)
    console.log('First name:', user?.firstName)
    console.log('Last name:', user?.lastName)
    console.log('Email:', user?.email)
  },
  { immediate: true },
)
</script>

<template>
  <AppNavbar />
  <KanbanBoard projectId="" />
    <RouterView />
  <AppFooter />
</template>
