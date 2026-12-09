<script setup lang="ts">
import AppFooter from './components/layout/AppFooter.vue'
import AppNavbar from './components/layout/AppNavbar.vue'

import { provide } from 'vue'
import { currentUser } from './stores/auth'

provide('currentUser', currentUser)
</script>

<template>
  <AppNavbar />
    <RouterView />
  <AppFooter />
</template>
