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

const message = ref('')
const error = ref('')

async function signUp() {
  message.value = ''
  error.value = ''

  if (password.value.length < 8) {
    error.value = 'Password must be at least 8 characters.'
    return
  }

  if (password.value !== confirmPassword.value) {
    error.value = 'Passwords do not match.'
    return
  }

  try {
    await api.createUser({
      name: `${firstName.value.trim()} ${lastName.value.trim()}`,
      email: email.value.trim(),
    })

    message.value = 'Your profile has been created!'

    firstName.value = ''
    lastName.value = ''
    email.value = ''
    password.value = ''
    confirmPassword.value = ''

  } catch (e) {
    error.value = (e as Error).message
  }
}
</script>

<template>
  <div class="signup-page">

    <!-- Navigation -->
    <nav class="navbar">
      <a href="#" class="brand">KanBan Board</a>

      <div class="nav-login">
        <span>Already a member?</span>
        <a href="#" class="login-link">Log in</a>
      </div>
    </nav>

    <!-- Main content -->
    <main class="signup-container">

      <h1 class="page-title">
        KanBan Board: <span>Sign Up</span>
      </h1>

      <!-- Sign up card -->
      <section class="signup-card">

        <header class="card-header">
          <h2>Create your account</h2>
          <p>A little structure. A lot more progress.</p>
        </header>

        <form @submit.prevent="signUp">

          <!-- First and last name -->
          <div class="name-fields">

            <div class="form-group">
              <label for="firstName">First name</label>
              <input
                  id="firstName"
                  v-model="firstName"
                  type="text"
                  placeholder="Enter first name"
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
                  placeholder="Enter last name"
                  autocomplete="family-name"
                  required
              />
            </div>

          </div>

          <!-- Email -->
          <div class="form-group">
            <label for="email">Email address</label>
            <input
                id="email"
                v-model="email"
                type="email"
                placeholder="you@example.com"
                autocomplete="email"
                required
            />
          </div>

          <!-- Password -->
          <div class="form-group">
            <label for="password">Password</label>

            <div class="password-wrapper">
              <input
                  id="password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  placeholder="Create a password"
                  autocomplete="new-password"
                  minlength="8"
                  required
              />

              <button
                  type="button"
                  class="eye-button"
                  @click="showPassword = !showPassword"
                  :aria-label="showPassword ? 'Hide password' : 'Show password'"
              >
                {{ showPassword ? 'Hide' : 'Show' }}
              </button>
            </div>

            <small>Use at least 8 characters.</small>
          </div>

          <!-- Confirm password -->
          <div class="form-group">
            <label for="confirmPassword">Re-enter password</label>

            <div class="password-wrapper">
              <input
                  id="confirmPassword"
                  v-model="confirmPassword"
                  :type="showConfirmPassword ? 'text' : 'password'"
                  placeholder="Re-enter your password"
                  autocomplete="new-password"
                  required
              />

              <button
                  type="button"
                  class="eye-button"
                  @click="showConfirmPassword = !showConfirmPassword"
                  :aria-label="showConfirmPassword ? 'Hide password' : 'Show password'"
              >
                {{ showConfirmPassword ? 'Hide' : 'Show' }}
              </button>
            </div>
          </div>

          <!-- Feedback messages -->
          <p v-if="error" class="error-message">
            {{ error }}
          </p>

          <p v-if="message" class="success-message">
            {{ message }}
          </p>

          <!-- Submit button -->
          <button type="submit" class="create-button">
            Create account
          </button>

        </form>

        <!-- Terms and privacy -->
        <p class="terms">
          By creating an account, you agree to our
          <a href="#">Terms of Service</a>
          and <a href="#">Privacy Policy</a>.
        </p>

        <!-- Login link -->
        <p class="bottom-login">
          Already have an account?
          <a href="#">Log in</a>
        </p>

      </section>
    </main>
  </div>
</template>

<style scoped>

/* =========================
   GENERAL PAGE
========================= */

.signup-page {
  min-height: 100vh;
  background: #2c3031;
  color: #ffffff;
  font-family: Arial, Helvetica, sans-serif;
}

/* =========================
   NAVIGATION BAR
========================= */

.navbar {
  height: 65px;
  background: #25292a;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6%;
  box-sizing: border-box;
}

.brand {
  color: #ff793e;
  font-size: 18px;
  font-weight: bold;
  text-decoration: none;
}

.nav-login {
  display: flex;
  align-items: center;
  gap: 22px;
  font-size: 13px;
}

.login-link,
.bottom-login a {
  color: #ff693d;
  font-weight: bold;
  text-decoration: underline;
  cursor: pointer;
}

/* =========================
   MAIN CONTENT
========================= */

.signup-container {
  min-height: calc(100vh - 65px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 35px 24px 55px;
  box-sizing: border-box;
}

.page-title {
  font-size: 38px;
  font-weight: bold;
  margin: 0 0 32px;
  text-align: center;
}

.page-title span {
  color: #ff713f;
}

/* =========================
   SIGN UP CARD
========================= */

.signup-card {
  width: 100%;
  max-width: 440px;
  background: #f8f7f4;
  color: #171717;
  border-radius: 20px;
  padding: 36px 40px;
  box-sizing: border-box;
}

.card-header h2 {
  font-size: 23px;
  margin: 0 0 7px;
}

.card-header p {
  color: #73798b;
  font-size: 14px;
  margin: 0 0 25px;
}

/* =========================
   FORM FIELDS
========================= */

.name-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}

.form-group {
  display: flex;
  flex-direction: column;
  margin-bottom: 20px;
  min-width: 0;
}

.form-group label {
  font-size: 13px;
  margin-bottom: 8px;
}

.form-group input {
  width: 100%;
  height: 46px;
  box-sizing: border-box;
  border: 1px solid #b9b9b9;
  border-radius: 9px;
  background: #ffffff;
  padding: 0 13px;
  font-size: 14px;
  outline: none;
  color: #222222;
}

.form-group input:focus {
  border-color: #ff793e;
  box-shadow: 0 0 0 2px #ff793e25;
}

.form-group input::placeholder {
  color: #82889a;
}

.form-group small {
  color: #73798b;
  font-size: 11px;
  margin-top: 7px;
}

/* =========================
   PASSWORD FIELDS
========================= */

.password-wrapper {
  position: relative;
}

.password-wrapper input {
  padding-right: 55px;
}

.eye-button {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  border: none;
  background: transparent;
  color: #59606b;
  cursor: pointer;
  font-size: 12px;
}

/* =========================
   CREATE ACCOUNT BUTTON
========================= */

.create-button {
  width: 100%;
  height: 48px;
  border: none;
  border-radius: 9px;
  background: #ff793e;
  color: #171717;
  font-size: 14px;
  font-weight: bold;
  cursor: pointer;
  margin-top: 4px;
  transition: background 0.2s;
}

.create-button:hover {
  background: #ed6630;
}

/* =========================
   FEEDBACK MESSAGES
========================= */

.error-message {
  color: #c62828;
  font-size: 13px;
}

.success-message {
  color: #247a42;
  font-size: 13px;
}

/* =========================
   TERMS AND LOGIN
========================= */

.terms {
  color: #74798a;
  font-size: 12px;
  line-height: 1.5;
  text-align: center;
  margin: 18px 0 22px;
}

.terms a {
  color: #515a70;
}

.bottom-login {
  font-size: 13px;
  text-align: center;
  margin: 0;
}

.bottom-login a {
  margin-left: 5px;
}

/* =========================
   TABLET AND MOBILE
========================= */

@media (max-width: 767px) {

  .navbar {
    height: 55px;
    padding: 0 16px;
  }

  .brand {
    font-size: 15px;
  }

  .nav-login {
    font-size: 10px;
    gap: 12px;
  }

  .signup-container {
    min-height: calc(100vh - 55px);
    justify-content: flex-start;
    padding: 35px 16px 40px;
  }

  .page-title {
    font-size: 27px;
    margin-bottom: 25px;
  }

  .signup-card {
    max-width: 440px;
    padding: 26px 24px;
    border-radius: 16px;
  }

  .card-header h2 {
    font-size: 19px;
  }

  .card-header p {
    font-size: 12px;
    margin-bottom: 20px;
  }

  .form-group {
    margin-bottom: 16px;
  }

  .form-group label {
    font-size: 12px;
  }

  .form-group input {
    height: 42px;
    font-size: 13px;
  }

  .form-group small {
    font-size: 10px;
  }

  .create-button {
    height: 43px;
    font-size: 13px;
  }

  .terms {
    font-size: 10px;
  }

  .bottom-login {
    font-size: 11px;
  }
}

/* =========================
   SMALL MOBILE SCREENS
========================= */

@media (max-width: 400px) {

  .page-title {
    font-size: 23px;
  }

  .signup-card {
    padding: 22px 18px;
  }

  .name-fields {
    gap: 10px;
  }

  .navbar {
    padding: 0 12px;
  }

  .nav-login {
    gap: 8px;
  }
}

/* =========================
   EXTRA LARGE DESKTOP
========================= */

@media (min-width: 1200px) {

  .signup-card {
    max-width: 460px;
    padding: 40px 45px;
  }

  .page-title {
    font-size: 42px;
  }

  .signup-container {
    padding-top: 45px;
    padding-bottom: 60px;
  }
}

</style>