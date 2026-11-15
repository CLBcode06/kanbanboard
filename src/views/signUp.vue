
<script setup lang="ts">
import { useSignUp } from './useSignUp'

// Emit navigation events to App.vue.
const emit = defineEmits<{
  navigate: [path: string]
}>()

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

  // Input references used to focus the first invalid field.
  firstNameInput,
  lastNameInput,
  emailInput,
  passwordInput,
  confirmPasswordInput,

  signUp
} = useSignUp()

// Explicitly mark template input references as used.
// These references allow useSignUp() to focus the first invalid field.
void [
  firstNameInput,
  lastNameInput,
  emailInput,
  passwordInput,
  confirmPasswordInput,
]
</script>

<template>
  <div class="signup-page">

    <!-- Navigation -->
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
        <a href="/login">Log in</a>
      </p>
    </header>

    <!-- Signup form -->
    <main class="signup-container">
      <section class="signup-card">

        <!-- Heading -->
        <div class="card-heading">
          <h1>
            KanBan Board:
            <span class="orange-text">Sign Up</span>
          </h1>

          <p>Create an account to get started.</p>
        </div>

        <form
            class="signup-form"
            @submit.prevent="signUp"
            novalidate
        >

          <!-- First and last name -->
          <div class="name-fields">

            <!-- First name -->
            <div class="form-group">
              <label for="firstName">First name</label>

              <input
                  id="firstName"
                  ref="firstNameInput"
                  v-model="firstName"
                  type="text"
                  placeholder="First name"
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

            <!-- Last name -->
            <div class="form-group">
              <label for="lastName">Last name</label>

              <input
                  id="lastName"
                  ref="lastNameInput"
                  v-model="lastName"
                  type="text"
                  placeholder="Last name"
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
                placeholder="Enter your email"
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
                  placeholder="At least 8 characters"
                  autocomplete="new-password"
                  :aria-invalid="!!errors.password"
                  :aria-describedby="errors.password ? 'password-error' : undefined"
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
                  :aria-label="showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'"
                  @click="showConfirmPassword = !showConfirmPassword"
              >
                {{ showConfirmPassword ? 'Hide' : 'Show' }}
              </button>
            </div>

            <div class="field-error-container">
              <p
                  v-if="errors.confirmPassword"
                  id="confirmPassword-error"
                  class="field-error"
                  role="alert"
              >
                <span aria-hidden="true">⚠</span>
                {{ errors.confirmPassword }}
              </p>
            </div>
          </div>

          <!-- General error -->
          <p
              v-if="message"
              class="feedback error"
              role="alert"
          >
            {{ message }}
          </p>

          <!-- Success message -->
          <p
              v-if="successMessage"
              class="feedback success"
              role="status"
          >
            {{ successMessage }}
          </p>

          <!-- Submit -->
          <button type="submit" class="create-account">
            Create account
          </button>

        </form>

        <!-- Terms and privacy policy -->
        <p class="terms">
          By creating an account, you agree to our

          <a
              href="/terms"
              @click.prevent="emit('navigate', '/terms')"
          >
            Terms of Service
          </a>

          and

          <a
              href="/privacy"
              @click.prevent="emit('navigate', '/privacy')"
          >
            Privacy Policy
          </a>.
        </p>

        <!-- Footer -->
        <div class="bottom-login">
          <p>
            Already have an account?
            <a href="/login">Log in</a>
          </p>
        </div>

      </section>
    </main>
  </div>
</template>
