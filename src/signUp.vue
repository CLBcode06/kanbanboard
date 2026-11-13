
<script setup lang="ts">
import { ref } from 'vue'
import { api } from './api'

const name = ref('')
const email = ref('')
const message = ref('')
const error = ref('')

async function signUp() {
  try {
    await api.createUser({
      name: name.value,
      email: email.value,
    })

    message.value = 'Account created successfully!'
    error.value = ''
    name.value = ''
    email.value = ''
  } catch (e) {
    error.value = (e as Error).message
    message.value = ''
  }
}
</script>

<template>
  <main class="mx-auto my-12 max-w-md px-4">
    <section class="card space-y-4">
      <h1 class="text-2xl font-bold text-center">
        Create an Account
      </h1>

      <p class="text-center text-stone-500">
        Sign up to get started!
      </p>

      <form class="space-y-3" @submit.prevent="signUp">
        <div>
          <label class="mb-1 block text-sm font-medium">
            Full Name
          </label>
          <input
              v-model="name"
              class="input w-full"
              placeholder="Enter your name"
              required
          />
        </div>

        <div>
          <label class="mb-1 block text-sm font-medium">
            Email Address
          </label>
          <input
              v-model="email"
              class="input w-full"
              type="email"
              placeholder="Enter your email"
              required
          />
        </div>

        <button class="btn w-full">
          Sign Up
        </button>
      </form>

      <p v-if="message" class="text-sm text-green-600">
        {{ message }}
      </p>

      <p v-if="error" class="text-sm text-red-600">
        {{ error }}
      </p>
    </section>
  </main>
</template>
