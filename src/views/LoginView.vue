<script setup lang="ts">
import { useLogin } from './useLogin'
import AuthLayout from '../components/layout/AuthLayout.vue'
import { useRouter } from 'vue-router'
import '../assets/css/auth.css'

const router = useRouter()

const {
  email,
  password,
  showPassword,
  isSubmitting,
  message,
  successMessage,
  errors,
  emailInput,
  passwordInput,
  login,
} = useLogin(() => {
  void router.push('/projects')
})

// Keep input references available for Vue's template.
void [emailInput, passwordInput]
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
    <form class="signup-form" novalidate @submit.prevent="login">
      <!-- Email or username -->
      <div class="form-group">
        <label for="login-email">Email address or username</label>

        <input
            id="login-email"
            ref="emailInput"
            v-model="email"
            type="text"
            placeholder="Enter your email address or username"
            autocomplete="username"
            :aria-invalid="!!errors.email"
            :aria-describedby="errors.email ? 'login-email-error' : undefined"
        />

        <div class="field-error-container">
          <p v-if="errors.email" id="login-email-error" class="field-error" role="alert">
            <span aria-hidden="true">⚠</span>
            {{ errors.email }}
          </p>
        </div>
      </div>

      <!-- Password -->
      <div class="form-group">
        <label for="login-password">Password</label>

        <div class="password-wrapper">
          <input
            id="login-password"
            ref="passwordInput"
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Enter your password"
            autocomplete="current-password"
            :aria-invalid="!!errors.password"
            :aria-describedby="errors.password ? 'login-password-error' : undefined"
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

        <div class="field-error-container">
          <p v-if="errors.password" id="login-password-error" class="field-error" role="alert">
            <span aria-hidden="true">⚠</span>
            {{ errors.password }}
          </p>
        </div>
      </div>

      <!-- Shared message area -->
      <div class="form-feedback-container">
        <p v-if="message" class="feedback error" role="alert">
          {{ message }}
        </p>

        <p v-else-if="successMessage" class="feedback success" role="status">
          {{ successMessage }}
        </p>
      </div>

      <!-- Login button -->
      <button type="submit" class="create-account" :disabled="isSubmitting">
        {{ isSubmitting ? 'Logging in...' : 'Log In' }}
      </button>
    </form>
  </AuthLayout>
</template>
