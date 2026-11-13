
<script setup lang="ts">
import { ref } from 'vue'
import { api } from './api'

const firstName = ref('')
const lastName = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')

const showPassword = ref(false)
const showConfirmPassword = ref(false)

const error = ref('')
const message = ref('')

async function signUp() {
  error.value = ''
  message.value = ''

  if (
      !firstName.value.trim() ||
      !lastName.value.trim() ||
      !email.value.trim() ||
      !password.value ||
      !confirmPassword.value
  ) {
    error.value = 'Please complete all fields.'
    return
  }

  if (password.value.length < 8) {
    error.value = 'Your password must be at least 8 characters long.'
    return
  }

  if (password.value !== confirmPassword.value) {
    error.value = 'Your passwords do not match.'
    return
  }

  try {
    await api.createUser({
      name: `${firstName.value.trim()} ${lastName.value.trim()}`,
      email: email.value.trim()
    })

    message.value = 'Your account has been created successfully.'

    firstName.value = ''
    lastName.value = ''
    email.value = ''
    password.value = ''
    confirmPassword.value = ''
  } catch {
    error.value = 'Something went wrong. Please try again.'
  }
}
</script>

<template>
  <div class="signup-page">
    <nav class="navbar">
      <div class="logo">KanBan Board</div>

      <div class="nav-login">
        Already a member?
        <a href="/login">Log in</a>
      </div>
    </nav>

    <main class="signup-container">
      <section class="signup-card">
        <div class="card-heading">
          <h1>
            KanBan Board: <span class="orange-text">Sign Up</span>
          </h1>
          <p>Create an account to get started.</p>
        </div>

        <form @submit.prevent="signUp">
          <div class="name-fields">
            <div class="form-group">
              <label for="firstName">First name</label>
              <input
                  id="firstName"
                  v-model="firstName"
                  type="text"
                  placeholder="First name"
                  autocomplete="given-name"
                  required
              />
            </div>

            <div class="form-group">
              <label for="lastName">Last name</label>
              <input
                  id="lastName"
                  v-model="lastName"
                  type="text"
                  placeholder="Last name"
                  autocomplete="family-name"
                  required
              />
            </div>
          </div>

          <div class="form-group">
            <label for="email">Email address</label>
            <input
                id="email"
                v-model="email"
                type="email"
                placeholder="Enter your email"
                autocomplete="email"
                required
            />
          </div>

          <div class="form-group">
            <label for="password">Password</label>
            <div class="password-wrapper">
              <input
                  id="password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  placeholder="At least 8 characters"
                  autocomplete="new-password"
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

          <div class="form-group">
            <label for="confirmPassword">Confirm password</label>
            <div class="password-wrapper">
              <input
                  id="confirmPassword"
                  v-model="confirmPassword"
                  :type="showConfirmPassword ? 'text' : 'password'"
                  placeholder="Confirm your password"
                  autocomplete="new-password"
                  required
              />
              <button
                  type="button"
                  class="toggle-password"
                  :aria-label="showConfirmPassword ? 'Hide password' : 'Show password'"
                  @click="showConfirmPassword = !showConfirmPassword"
              >
                {{ showConfirmPassword ? 'Hide' : 'Show' }}
              </button>
            </div>
          </div>

          <p v-if="error" class="feedback error" role="alert">
            {{ error }}
          </p>

          <p v-if="message" class="feedback success" role="status">
            {{ message }}
          </p>

          <button type="submit" class="create-account">
            Create account
          </button>
        </form>

        <p class="terms">
          By creating an account, you agree to our
          <a href="/terms">Terms of Service</a>
          and
          <a href="/privacy">Privacy Policy</a>.
        </p>

        <p class="bottom-login">
          Already have an account?
          <a href="/login">Log in</a>
        </p>
      </section>
    </main>
  </div>
</template>

<style scoped>
:global(*) {
  box-sizing: border-box;
}

:global(html),
:global(body),
:global(#app) {
  margin: 0;
  min-height: 100%;
  font-family: Arial, Helvetica, sans-serif;
}

:global(body) {
  background: #f3f5f7;
}

.signup-page {
  min-height: 100vh;
  background: #f3f5f7;
  color: #17212b;
}

/* Navigation */

.navbar {
  width: 100%;
  height: 85px;
  padding: 0 7%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #ffffff;
  border-bottom: 1px solid #dce1e7;
  box-shadow: 0 2px 8px rgba(23, 33, 43, 0.06);
}

.logo {
  font-size: 23px;
  font-weight: 700;
  color: #17212b;
  letter-spacing: -0.5px;
}

.nav-login {
  font-size: 15px;
  color: #344054;
}

a {
  color: #C64A00;
  font-weight: 600;
  text-decoration: none;
}

a:hover {
  color: #A83B00;
  text-decoration: underline;
}

/* Heading */

.orange-text {
  color: #C64A00;
}

/* Sign-up layout */

.signup-container {
  min-height: calc(100vh - 85px);
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 30px 20px;
}

.signup-card {
  width: 100%;
  max-width: 460px;
  padding: 32px;
  background: #ffffff;
  border: 1px solid #e1e5ea;
  border-radius: 12px;
  box-shadow: 0 8px 28px rgba(23, 33, 43, 0.08);
}

.card-heading {
  text-align: center;
  margin-bottom: 25px;
}

.card-heading h1 {
  margin: 0 0 10px;
  color: #17212b;
  font-size: 26px;
  font-weight: 700;
}

.card-heading p {
  margin: 0;
  color: #475467;
  font-size: 14px;
}

/* Form fields */

.form-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 17px;
  min-width: 0;
}

.name-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

label {
  color: #344054;
  font-size: 14px;
  font-weight: 600;
}

input {
  width: 100%;
  height: 45px;
  padding: 0 12px;
  border: 1px solid #98a2b3;
  border-radius: 6px;
  background: #ffffff;
  color: #17212b;
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}

input::placeholder {
  color: #667085;
}

input:focus {
  border-color: #C64A00;
  box-shadow: 0 0 0 3px rgba(198, 74, 0, 0.16);
}

/* Password visibility */

.password-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.password-wrapper input {
  padding-right: 65px;
}

.toggle-password {
  position: absolute;
  right: 12px;
  border: none;
  background: transparent;
  color: #C64A00;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.toggle-password:hover {
  color: #A83B00;
  text-decoration: underline;
}

.toggle-password:focus-visible {
  outline: 2px solid #C64A00;
  outline-offset: 3px;
  border-radius: 3px;
}

/* Feedback messages */

.feedback {
  margin: 0 0 15px;
  font-size: 14px;
  line-height: 1.4;
}

.error {
  color: #b42318;
}

.success {
  color: #176b3a;
}

/* Create account button */

.create-account {
  width: 100%;
  height: 46px;
  margin-top: 4px;
  border: none;
  border-radius: 6px;
  background: #C64A00;
  color: #ffffff;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s, transform 0.2s;
}

.create-account:hover {
  background: #A83B00;
}

.create-account:active {
  transform: scale(0.99);
}

.create-account:focus-visible {
  outline: 3px solid #17212b;
  outline-offset: 3px;
}

/* Terms and login links */

.terms {
  margin: 20px 0 0;
  color: #475467;
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}

.bottom-login {
  margin: 20px 0 0;
  padding-top: 17px;
  border-top: 1px solid #e1e5ea;
  color: #475467;
  font-size: 13px;
  text-align: center;
}

/* Desktop */

@media (min-width: 768px) {
  .signup-page {
    height: 100vh;
    overflow: hidden;
  }

  .signup-container {
    height: calc(100vh - 85px);
    min-height: 0;
    overflow-y: auto;
  }
}

/* Short desktop screens */

@media (min-width: 768px) and (max-height: 650px) {
  .signup-page {
    height: auto;
    min-height: 100vh;
    overflow: auto;
  }

  .signup-container {
    height: auto;
    min-height: calc(100vh - 85px);
    padding-top: 20px;
    padding-bottom: 20px;
  }

  .signup-card {
    padding: 25px;
  }

  .card-heading {
    margin-bottom: 18px;
  }

  .form-group {
    margin-bottom: 12px;
  }
}

/* Mobile */

@media (max-width: 767px) {
  .navbar {
    height: 72px;
    padding: 0 5%;
  }

  .logo {
    font-size: 19px;
  }

  .nav-login {
    font-size: 13px;
  }

  .signup-container {
    min-height: calc(100vh - 72px);
    padding: 25px 16px;
  }

  .signup-card {
    max-width: 460px;
    padding: 26px 22px;
  }

  .card-heading h1 {
    font-size: 23px;
  }
}

/* Small mobile screens */

@media (max-width: 400px) {
  .navbar {
    padding: 0 4%;
  }

  .logo {
    font-size: 17px;
  }

  .nav-login {
    font-size: 12px;
  }

  .signup-card {
    padding: 22px 17px;
  }

  .name-fields {
    grid-template-columns: 1fr;
    gap: 0;
  }
}
</style>
