<script setup lang="ts">
import { ref } from 'vue'
import AuthLayout from '../components/layout/AuthLayout.vue'
import { useRouter } from 'vue-router'
import '../assets/css/auth.css'

const router = useRouter()

const emit = defineEmits<{
  navigate: [path: string]
}>()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
</script>

<template>
  <AuthLayout
      title="Log In"
      subtitle="Welcome back! Log in to your account."
      footer-text="Don't have an account?"
      footer-link-text="Sign up"
      footer-link="/signUp"
      @navigate="router.push($event)"
  >
    <form class="signup-form" @submit.prevent>
      <!-- Email -->
      <div class="form-group">
        <label for="login-email">Email address</label>

        <input
            id="login-email"
            v-model="email"
            type="email"
            placeholder="Enter your email address"
            autocomplete="email"
            required
        />
      </div>

      <!-- Password -->
      <div class="form-group">
        <label for="login-password">Password</label>

        <div class="password-wrapper">
          <input
              id="login-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Enter your password"
              autocomplete="current-password"
              required
          />

          <button
              type="button"
              class="toggle-password"
              :aria-label="showPassword ? 'Hide password' : 'Show password'"
              @click="showPassword = !showPassword"
          >
            {{ showPassword ? 'Hide' : 'Show' }}
          </button>
        </div>
      </div>

      <!-- Login button -->
      <button type="submit" class="create-account">
        Log In
      </button>
    </form>
  </AuthLayout>
</template>
