
import { ref, nextTick } from 'vue'
import { api } from '../api'

type FieldName =
    | 'firstName'
    | 'lastName'
    | 'email'
    | 'password'
    | 'confirmPassword'

export function useSignUp(onSuccess?: () => void) {
    // Form fields
    const firstName = ref('')
    const lastName = ref('')
    const email = ref('')
    const password = ref('')
    const confirmPassword = ref('')

    // Password visibility
    const showPassword = ref(false)
    const showConfirmPassword = ref(false)

    // Form feedback
    const message = ref('')
    const successMessage = ref('')

    // Validation errors
    const errors = ref<Record<FieldName, string>>({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        confirmPassword: '',
    })

    // Input references
    const firstNameInput = ref<HTMLInputElement | null>(null)
    const lastNameInput = ref<HTMLInputElement | null>(null)
    const emailInput = ref<HTMLInputElement | null>(null)
    const passwordInput = ref<HTMLInputElement | null>(null)
    const confirmPasswordInput = ref<HTMLInputElement | null>(null)

    // Clear validation and feedback messages.
    function clearErrors() {
        for (const field of Object.keys(errors.value) as FieldName[]) {
            errors.value[field] = ''
        }

        message.value = ''
        successMessage.value = ''
    }

    // Sign-up function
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
            errors.value.password =
                'Your password must be at least 8 characters long.'
        }

        // Confirm password validation
        if (!confirmPassword.value) {
            errors.value.confirmPassword = 'Please confirm your password.'
        } else if (password.value !== confirmPassword.value) {
            errors.value.confirmPassword = 'Your passwords do not match.'
        }

        // Find the first invalid field.
        const firstInvalidField = (
            [
                ['firstName', firstNameInput],
                ['lastName', lastNameInput],
                ['email', emailInput],
                ['password', passwordInput],
                ['confirmPassword', confirmPasswordInput],
            ] as const
        ).find(([field]) => errors.value[field])

        // Focus the first invalid input.
        if (firstInvalidField) {
            await nextTick()
            firstInvalidField[1].value?.focus()
            return
        }

        // Create account.
        try {
            await api.createUser({
                firstName: firstName.value.trim(),
                lastName: lastName.value.trim(),
                email: email.value.trim(),
                password: password.value,
            })

            successMessage.value =
                'Your account has been created successfully!'

            // Reset form fields.
            firstName.value = ''
            lastName.value = ''
            email.value = ''
            password.value = ''
            confirmPassword.value = ''

            // Navigate only after successful account creation.
            onSuccess?.()
        } catch (error) {
            message.value =
                error instanceof Error
                    ? error.message
                    : 'Something went wrong. Please try again.'
        }
    }

    return {
        // Form fields
        firstName,
        lastName,
        email,
        password,
        confirmPassword,

        // Password visibility
        showPassword,
        showConfirmPassword,

        // Feedback
        message,
        successMessage,

        // Validation
        errors,

        // Input references
        firstNameInput,
        lastNameInput,
        emailInput,
        passwordInput,
        confirmPasswordInput,

        // Functions
        signUp,
    }
}
