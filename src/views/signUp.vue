
<script setup lang="ts">
import { useSignUp } from './useSignUp'
import AuthLayout from './components/authLayout.vue'

const emit = defineEmits<{
  navigate: [path: string]
}>()

// Change this path to redirect users somewhere else after signup.
const successDestination = '/test'

const {
  firstName,
  lastName,
  email,
  password,
  confirmPassword,
  showPassword,
  showConfirmPassword,
  message,
  successMessage,
  errors,
  firstNameInput,
  lastNameInput,
  emailInput,
  passwordInput,
  confirmPasswordInput,
  signUp
} = useSignUp(() => {
  emit('navigate', successDestination)
})

// Keep input references available for Vue's template.
void [
  firstNameInput,
  lastNameInput,
  emailInput,
  passwordInput,
  confirmPasswordInput,
]
</script>

<template>
  <AuthLayout
      title="Sign Up"
      subtitle="Create an account to get started."
      footer-text="Already have an account?"
      footer-link-text="Log in"
      footer-link="/login"
      @navigate="emit('navigate', $event)"
  >
    <form class="signup-form" @submit.prevent="signUp">

      <!-- First and last name -->
      <div class="name-fields">

        <div class="form-group">
          <label for="firstName">First name</label>

          <input
              id="firstName"
              ref="firstNameInput"
              v-model="firstName"
              type="text"
              placeholder="Enter your first name"
              autocomplete="given-name"
              :aria-invalid="!!errors.firstName"
              :aria-describedby="errors.firstName ? 'firstName-error' : undefined"
          />

          <div class="field-error-container">
            <p
                v-if="errors.firstName"
                id="firstName-error"
                class="field-error"
                role="alert"
            >
              <span aria-hidden="true">⚠</span>
              {{ errors.firstName }}
            </p>
          </div>
        </div>

        <div class="form-group">
          <label for="lastName">Last name</label>

          <input
              id="lastName"
              ref="lastNameInput"
              v-model="lastName"
              type="text"
              placeholder="Enter your last name"
              autocomplete="family-name"
              :aria-invalid="!!errors.lastName"
              :aria-describedby="errors.lastName ? 'lastName-error' : undefined"
          />

          <div class="field-error-container">
            <p
                v-if="errors.lastName"
                id="lastName-error"
                class="field-error"
                role="alert"
            >
              <span aria-hidden="true">⚠</span>
              {{ errors.lastName }}
            </p>
          </div>
        </div>

      </div>

      <!-- Email -->
      <div class="form-group">
        <label for="email">Email address</label>

        <input
            id="email"
            ref="emailInput"
            v-model="email"
            type="email"
            placeholder="Enter your email address"
            autocomplete="email"
            :aria-invalid="!!errors.email"
            :aria-describedby="errors.email ? 'email-error' : undefined"
        />

        <div class="field-error-container">
          <p
              v-if="errors.email"
              id="email-error"
              class="field-error"
              role="alert"
          >
            <span aria-hidden="true">⚠</span>
            {{ errors.email }}
          </p>
        </div>
      </div>

      <!-- Password -->
      <div class="form-group">
        <label for="password">Password</label>

        <div class="password-wrapper">
          <input
              id="password"
              ref="passwordInput"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Create a password"
              autocomplete="new-password"
              :aria-invalid="!!errors.password"
              :aria-describedby="errors.password ? 'password-error' : undefined"
          />

          <button
              type="button"
              class="toggle-password"
              @click="showPassword = !showPassword"
              :aria-label="showPassword ? 'Hide password' : 'Show password'"
          >
            {{ showPassword ? 'Hide' : 'Show' }}
          </button>
        </div>

        <div class="field-error-container">
          <p
              v-if="errors.password"
              id="password-error"
              class="field-error"
              role="alert"
          >
            <span aria-hidden="true">⚠</span>
            {{ errors.password }}
          </p>
        </div>
      </div>

      <!-- Confirm password -->
      <div class="form-group">
        <label for="confirmPassword">Confirm password</label>

        <div class="password-wrapper">
          <input
              id="confirmPassword"
              ref="confirmPasswordInput"
              v-model="confirmPassword"
              :type="showConfirmPassword ? 'text' : 'password'"
              placeholder="Confirm your password"
              autocomplete="new-password"
              :aria-invalid="!!errors.confirmPassword"
              :aria-describedby="errors.confirmPassword ? 'confirmPassword-error' : undefined"
          />

          <button
              type="button"
              class="toggle-password"
              @click="showConfirmPassword = !showConfirmPassword"
              :aria-label="showConfirmPassword ? 'Hide password' : 'Show password'"
          >
            {{ showConfirmPassword ? 'Hide' : 'Show' }}
          </button>
        </div>
      </div>

      <!-- Shared message area -->
      <div class="form-feedback-container">

        <!-- Confirm-password validation -->
        <p
            v-if="errors.confirmPassword"
            id="confirmPassword-error"
            class="field-error"
            role="alert"
        >
          <span aria-hidden="true">⚠</span>
          {{ errors.confirmPassword }}
        </p>

        <!-- General error -->
        <p
            v-else-if="message"
            class="feedback error"
            role="alert"
        >
          {{ message }}
        </p>

        <!-- Success message -->
        <p
            v-else-if="successMessage"
            class="feedback success"
            role="status"
        >
          {{ successMessage }}
        </p>

      </div>

      <!-- Submit -->
      <button
          type="submit"
          class="create-account"
      >
        Create Account
      </button>

    </form>

    <!-- Terms and privacy policy -->
    <p class="terms">
      By creating an account, you agree to our
      <a href="/terms" @click.prevent="emit('navigate', '/terms')">
        Terms of Service
      </a>
      and
      <a href="/privacy" @click.prevent="emit('navigate', '/privacy')">
        Privacy Policy
      </a>.
    </p>

  </AuthLayout>
</template>
