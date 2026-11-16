
<script setup lang="ts">
defineProps<{
  title: string
  subtitle: string
  footerText: string
  footerLinkText: string
  footerLink: string
}>()

const emit = defineEmits<{
  navigate: [path: string]
}>()
</script>

<template>
  <div class="signup-page">

    <!-- Shared navigation -->
    <header class="navbar">
      <a
          href="/"
          class="logo"
          @click.prevent="emit('navigate', '/')"
      >
        KanBan Board
      </a>

      <p class="nav-login">
        Already a member?
        <a
            href="/login"
            @click.prevent="emit('navigate', '/login')"
        >
          Log in
        </a>
      </p>
    </header>

    <!-- Shared authentication container -->
    <main class="signup-container">
      <section class="signup-card">

        <!-- Shared page heading -->
        <div class="card-heading">
          <h1>
            KanBan Board:
            <span class="orange-text">{{ title }}</span>
          </h1>

          <p>{{ subtitle }}</p>
        </div>

        <!-- Individual authentication form -->
        <slot />

        <!-- Shared footer -->
        <div class="bottom-login">
          <p>
            {{ footerText }}

            <a
                :href="footerLink"
                @click.prevent="emit('navigate', footerLink)"
            >
              {{ footerLinkText }}
            </a>
          </p>
        </div>

      </section>
    </main>

  </div>
</template>
