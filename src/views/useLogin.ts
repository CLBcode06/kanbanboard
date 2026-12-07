import { ref, nextTick } from 'vue'
import { api } from '../api'
import { setAuth } from '../stores/auth'

type FieldName = 'email' | 'password'

export function useLogin(onSuccess?: () => void) {
  // Form fields
  const email = ref('')
  const password = ref('')

  // Password visibility
  const showPassword = ref(false)

  // Form state
  const isSubmitting = ref(false)
  const message = ref('')
  const successMessage = ref('')

  // Validation errors
  const errors = ref<Record<FieldName, string>>({
    email: '',
    password: '',
  })

  // Input references
  const emailInput = ref<HTMLInputElement | null>(null)
  const passwordInput = ref<HTMLInputElement | null>(null)

  // Clear validation and feedback messages.
  function clearErrors() {
    errors.value.email = ''
    errors.value.password = ''

    message.value = ''
    successMessage.value = ''
  }

  // Validate all form fields.
  function validateForm(): boolean {
    // Email or username validation
    const loginIdentifier = email.value.trim().toLowerCase()

    if (!loginIdentifier) {
      errors.value.email = 'Please enter your email address or username.'
    } else if (
        loginIdentifier !== 'admin' &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginIdentifier)
    ) {
      errors.value.email = 'Please enter a valid email address or username.'
    }

    // Password validation
    if (!password.value) {
      errors.value.password = 'Please enter your password.'
    }

    return !Object.values(errors.value).some(Boolean)
  }

  // Focus the first invalid input.
  async function focusFirstInvalidField() {
    const firstInvalidField = (
      [
        ['email', emailInput],
        ['password', passwordInput],
      ] as const
    ).find(([field]) => errors.value[field])

    if (!firstInvalidField) {
      return
    }

    await nextTick()
    firstInvalidField[1].value?.focus()
  }

  // Handle login form submission.
  async function login() {
    if (isSubmitting.value) {
      return
    }

    clearErrors()

    // Stop submission if frontend validation fails.
    if (!validateForm()) {
      await focusFirstInvalidField()
      return
    }

    isSubmitting.value = true

    try {
      // Send login credentials to the backend.
      const response = await api.login({
        email: email.value.trim().toLowerCase(),
        password: password.value,
      })

      // Save the authenticated user and session token
      // to the shared authentication store.
      setAuth(response.user, response.token)

      successMessage.value = 'Login successful! Redirecting...'

      // Clear the password after successful login.
      password.value = ''

      // Allow the success message to be displayed.
      await new Promise((resolve) => setTimeout(resolve, 1000))

      // Navigate after successful login.
      onSuccess?.()
    } catch (error) {
      // Display the backend error message when available.
      message.value =
        error instanceof Error ? error.message : 'Something went wrong. Please try again.'
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    // Form fields
    email,
    password,

    // Password visibility
    showPassword,

    // Form state
    isSubmitting,

    // Feedback
    message,
    successMessage,

    // Validation
    errors,

    // Input references
    emailInput,
    passwordInput,

    // Functions
    login,
  }
}
