<template>
  <nav class="mx-auto flex max-w-2xl gap-4 px-4 pt-6 text-sm">
    <RouterLink to="/" class="nav-link">Home</RouterLink>
    <RouterLink to="/settings" class="nav-link">Settings</RouterLink>
  </nav>

  <RouterView />
</template>

<style scoped>
.nav-link {
  color: #78716c;
}
.nav-link.router-link-exact-active {
  color: #1c1917;
  font-weight: 600;
}
</style>