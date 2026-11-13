
<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { api } from './api'

type FieldName =
    | 'firstName'
    | 'lastName'
    | 'email'
    | 'password'
    | 'confirmPassword'

const firstName = ref('')
const lastName = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')

const showPassword = ref(false)
const showConfirmPassword = ref(false)

const message = ref('')
const successMessage = ref('')

const errors = ref<Record<FieldName, string>>({
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: ''
})

const firstNameInput = ref<HTMLInputElement | null>(null)
const lastNameInput = ref<HTMLInputElement | null>(null)
const emailInput = ref<HTMLInputElement | null>(null)
const passwordInput = ref<HTMLInputElement | null>(null)
const confirmPasswordInput = ref<HTMLInputElement | null>(null)

function clearErrors() {
  for (const field of Object.keys(errors.value) as FieldName[]) {
    errors.value[field] = ''
  }

  message.value = ''
  successMessage.value = ''
}

async function signUp() {
  clearErrors()

  if (!firstName.value.trim()) {
    errors.value.firstName = 'Please enter your first name.'
  }

  if (!lastName.value.trim()) {
    errors.value.lastName = 'Please enter your last name.'
  }

  if (!email.value.trim()) {
    errors.value.email = 'Please enter your email address.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    errors.value.email = 'Please enter a valid email address.'
  }

  if (!password.value) {
    errors.value.password = 'Please enter a password.'
  } else if (password.value.length < 8) {
    errors.value.password = 'Your password must be at least 8 characters long.'
  }

  if (!confirmPassword.value) {
    errors.value.confirmPassword = 'Please confirm your password.'
  } else if (password.value !== confirmPassword.value) {
    errors.value.confirmPassword = 'Your passwords do not match.'
  }

  const firstInvalidField = (
      [
        ['firstName', firstNameInput],
        ['lastName', lastNameInput],
        ['email', emailInput],
        ['password', passwordInput],
        ['confirmPassword', confirmPasswordInput]
      ] as const
  ).find(([field]) => errors.value[field])

  if (firstInvalidField) {
    await nextTick()
    firstInvalidField[1].value?.focus()
    return
  }

  try {
    await api.createUser({
      name: `${firstName.value.trim()} ${lastName.value.trim()}`,
      email: email.value.trim()
    })

    successMessage.value = 'Your account has been created successfully!'

    firstName.value = ''
    lastName.value = ''
    email.value = ''
    password.value = ''
    confirmPassword.value = ''
  } catch (error) {
    message.value =
        error instanceof Error
            ? error.message
            : 'Something went wrong. Please try again.'
  }
}
</script>

<template>
  <div class="signup-page">
    <!-- Navigation -->
    <header class="navbar">
      <a href="/" class="logo">KanBan Board</a>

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

        <!-- Terms -->
        <p class="terms">
          By creating an account, you agree to our
          <a href="/terms">Terms of Service</a>
          and
          <a href="/privacy">Privacy Policy</a>.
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
