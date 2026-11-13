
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

  // First name validation
  if (!firstName.value.trim()) {
    errors.value.firstName = 'Please enter your first name.'
  }

  // Last name validation
  if (!lastName.value.trim()) {
    errors.value.lastName = 'Please enter your last name.'
  }

  // Email validation
  if (!email.value.trim()) {
    errors.value.email = 'Please enter your email address.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    errors.value.email = 'Please enter a valid email address.'
  }

  // Password validation
  if (!password.value) {
    errors.value.password = 'Please enter a password.'
  } else if (password.value.length < 8) {
    errors.value.password = 'Your password must be at least 8 characters long.'
  }

  // Confirm password validation
  if (!confirmPassword.value) {
    errors.value.confirmPassword = 'Please confirm your password.'
  } else if (password.value !== confirmPassword.value) {
    errors.value.confirmPassword = 'Your passwords do not match.'
  }

  // Focus the first invalid field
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
      <div class="navbar-content">
        <a href="/" class="brand">
          KanBan Board
        </a>

        <p class="navbar-login">
          Already a member?
          <a href="/login">Log in</a>
        </p>
      </div>
    </header>

    <!-- Signup form -->
    <main class="signup-main">
      <section class="signup-card">
        <div class="signup-heading">
          <h1>
            KanBan Board:
            <span>Sign Up</span>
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
                  aria-describedby="firstName-error"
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
                  aria-describedby="lastName-error"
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
                aria-describedby="email-error"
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
                  aria-describedby="password-error"
              />

              <button
                  type="button"
                  class="password-toggle"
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
                  aria-describedby="confirmPassword-error"
              />

              <button
                  type="button"
                  class="password-toggle"
                  :aria-label="
                  showConfirmPassword
                    ? 'Hide confirm password'
                    : 'Show confirm password'
                "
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
              class="form-message error-message"
              role="alert"
          >
            {{ message }}
          </p>

          <!-- Success message -->
          <p
              v-if="successMessage"
              class="form-message success-message"
              role="status"
          >
            {{ successMessage }}
          </p>

          <!-- Submit -->
          <button type="submit" class="signup-button">
            Create account
          </button>
        </form>

        <!-- Terms -->
        <p class="terms-text">
          By creating an account, you agree to our
          <a href="/terms">Terms of Service</a>
          and
          <a href="/privacy">Privacy Policy</a>.
        </p>

        <div class="card-footer">
          <p>
            Already have an account?
            <a href="/login">Log in</a>
          </p>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
/* Page */
.signup-page {
  min-height: 100vh;
  background: #f3f5f7;
  color: #202938;
  font-family: Arial, Helvetica, sans-serif;
}

/* Navigation */
.navbar {
  width: 100%;
  height: 64px;
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.04);
}

.navbar-content {
  width: min(100% - 48px, 1200px);
  height: 100%;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.brand {
  color: #202938;
  font-size: 18px;
  font-weight: 700;
  text-decoration: none;
}

.navbar-login {
  color: #475467;
  font-size: 12px;
}

.navbar-login a,
.signup-heading span,
.terms-text a,
.card-footer a {
  color: #c94b00;
  font-weight: 700;
  text-decoration: none;
}

.navbar-login a:hover,
.terms-text a:hover,
.card-footer a:hover {
  text-decoration: underline;
}

/* Main layout */
.signup-main {
  min-height: calc(100vh - 64px);
  box-sizing: border-box;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 48px 20px;
}

/* Signup card */
.signup-card {
  width: 100%;
  max-width: 440px;
  box-sizing: border-box;
  padding: 32px;
  background: #ffffff;
  border: 1px solid #e1e5e9;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
}

/* Heading */
.signup-heading {
  text-align: center;
  margin-bottom: 28px;
}

.signup-heading h1 {
  margin: 0 0 10px;
  color: #202938;
  font-size: 20px;
  font-weight: 700;
}

.signup-heading span {
  color: #c94b00;
}

.signup-heading p {
  margin: 0;
  color: #667085;
  font-size: 13px;
  line-height: 1.5;
}

/* Form */
.signup-form {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.name-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.form-group {
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin-bottom: 4px;
}

.form-group label {
  margin-bottom: 7px;
  color: #344054;
  font-size: 13px;
  font-weight: 600;
}

/* Inputs */
.form-group input {
  display: block;
  width: 100%;
  min-width: 0;
  height: 42px;
  box-sizing: border-box;
  padding: 0 12px;
  border: 1px solid #98a2b3;
  border-radius: 5px;
  background: #ffffff;
  color: #202938;
  font-family: inherit;
  font-size: 13px;
  transition: border-color 0.15s ease;
}

.form-group input::placeholder {
  color: #8490a3;
  opacity: 1;
}

.form-group input:hover {
  border-color: #667085;
}

.form-group input:focus {
  outline: 3px solid #2457a7;
  outline-offset: 2px;
}

.form-group input[aria-invalid="true"] {
  border: 2px solid #b42318;
}

/* Password input */
.password-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.password-wrapper input {
  padding-right: 62px;
}

.password-toggle {
  position: absolute;
  right: 10px;
  padding: 5px 0;
  border: none;
  background: transparent;
  color: #c94b00;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.password-toggle:hover {
  color: #963900;
  text-decoration: underline;
}

.password-toggle:focus-visible {
  outline: 2px solid #2457a7;
  outline-offset: 3px;
  border-radius: 2px;
}

/* Validation message space */
.field-error-container {
  width: 100%;
  height: 54px;
  box-sizing: border-box;
  padding-top: 7px;
}

/* Validation messages */
.field-error {
  display: block;
  width: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 7px 9px;
  border: 1px solid #d92d20;
  border-left: 3px solid #b42318;
  border-radius: 4px;
  background: #fff1f0;
  color: #912018;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.field-error span {
  margin-right: 3px;
}

/* General form messages */
.form-message {
  box-sizing: border-box;
  width: 100%;
  margin: 4px 0 12px;
  padding: 10px 12px;
  border-radius: 5px;
  font-size: 13px;
  line-height: 1.5;
}

.error-message {
  border: 1px solid #d92d20;
  background: #fff1f0;
  color: #912018;
}

.success-message {
  border: 1px solid #16804a;
  background: #ecfdf3;
  color: #17663a;
}

/* Submit button */
.signup-button {
  width: 100%;
  min-height: 44px;
  margin-top: 4px;
  padding: 10px 16px;
  border: none;
  border-radius: 5px;
  background: #c94b00;
  color: #ffffff;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease;
}

.signup-button:hover {
  background: #a83e00;
}

.signup-button:focus-visible {
  outline: 3px solid #2457a7;
  outline-offset: 3px;
}

/* Terms */
.terms-text {
  margin: 18px 0 0;
  color: #667085;
  font-size: 11px;
  line-height: 1.6;
  text-align: center;
}

.terms-text a {
  font-weight: 600;
}

/* Footer */
.card-footer {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #e5e7eb;
  text-align: center;
}

.card-footer p {
  margin: 0;
  color: #667085;
  font-size: 12px;
}

.card-footer a {
  font-weight: 700;
}

/* Responsive layout */
@media (max-width: 480px) {
  .navbar-content {
    width: calc(100% - 32px);
  }

  .signup-main {
    padding: 28px 16px;
    align-items: flex-start;
  }

  .signup-card {
    padding: 26px 20px;
  }

  .name-fields {
    gap: 10px;
  }
}

@media (max-width: 340px) {
  .name-fields {
    grid-template-columns: 1fr;
    gap: 0;
  }
}
</style>
