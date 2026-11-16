
<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

import SignUp from './views/signUp.vue'
import TermsOfServices from './views/termsOfServices.vue'
import PrivacyPolicy from './views/privacyPolicy.vue'

// Determine which page to display.
const currentPage = ref(getPageFromPath(window.location.pathname))

// Convert the URL into a page name.
function getPageFromPath(path: string): string {
  if (path === '/terms') return 'terms'
  if (path === '/privacy') return 'privacy'

  return 'signup'
}

// Navigate between pages without reloading.
function navigateTo(path: string) {
  window.history.pushState({}, '', path)

  updatePage()

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  })
}

// Update the displayed page.
function updatePage() {
  currentPage.value = getPageFromPath(window.location.pathname)
}

// Handle browser back and forward buttons.
function handlePopState() {
  updatePage()
}

// Register browser event listener.
onMounted(() => {
  window.addEventListener('popstate', handlePopState)
})

// Clean up browser event listener.
onUnmounted(() => {
  window.removeEventListener('popstate', handlePopState)
})
</script>

<template>
  <SignUp
      v-if="currentPage === 'signup'"
      @navigate="navigateTo"
  />

  <TermsOfServices
      v-else-if="currentPage === 'terms'"
      @navigate="navigateTo"
  />

  <PrivacyPolicy
      v-else-if="currentPage === 'privacy'"
      @navigate="navigateTo"
  />
</template>




<!--<script setup lang="ts">-->
<!--import { onMounted, reactive, ref } from 'vue'-->
<!--import { api } from './api'-->
<!--import type { UserWithPosts } from '../server/db/schema'-->
<!--import SignUp from './signUp.vue'-->

<!--const users = ref<UserWithPosts[]>([])-->
<!--const error = ref('')-->
<!--const newUser = reactive({ name: '', email: '' })-->
<!--const newPost = reactive({ title: '', body: '', authorId: 0 })-->

<!--async function load() {-->
<!--  try {-->
<!--    users.value = await api.getUsers()-->
<!--    error.value = ''-->
<!--  } catch (e) {-->
<!--    error.value = (e as Error).message-->
<!--  }-->
<!--}-->

<!--async function run(action: () => Promise<unknown>) {-->
<!--  try {-->
<!--    await action()-->
<!--    await load()-->
<!--  } catch (e) {-->
<!--    error.value = (e as Error).message-->
<!--  }-->
<!--}-->

<!--function addUser() {-->
<!--  void run(async () => {-->
<!--    await api.createUser({ ...newUser })-->
<!--    newUser.name = ''-->
<!--    newUser.email = ''-->
<!--  })-->
<!--}-->

<!--function addPost() {-->
<!--  void run(async () => {-->
<!--    await api.createPost({ ...newPost })-->
<!--    newPost.title = ''-->
<!--    newPost.body = ''-->
<!--  })-->
<!--}-->

<!--onMounted(load)-->
<!--</script>-->

<!--<template>-->
<!--  <main class="mx-auto my-8 max-w-2xl space-y-4 px-4">-->
<!--    <h1 class="text-2xl font-bold">Vue + Vite + SQLite</h1>-->
<!--    <p v-if="error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>-->

<!--    <section class="card">-->
<!--      <h2 class="mb-3 font-semibold">Add user</h2>-->
<!--      <form class="flex flex-wrap gap-2" @submit.prevent="addUser">-->
<!--        <input v-model="newUser.name" class="input" placeholder="Name" required />-->
<!--        <input v-model="newUser.email" class="input" type="email" placeholder="Email" required />-->
<!--        <button class="btn">Add</button>-->
<!--      </form>-->
<!--    </section>-->

<!--    <section v-if="users.length" class="card">-->
<!--      <h2 class="mb-3 font-semibold">Add post</h2>-->
<!--      <form class="flex flex-wrap gap-2" @submit.prevent="addPost">-->
<!--        <select v-model.number="newPost.authorId" class="input" required>-->
<!--          <option :value="0" disabled>Author…</option>-->
<!--          <option v-for="u in users" :key="u.id" :value="u.id">{{ u.name }}</option>-->
<!--        </select>-->
<!--        <input v-model="newPost.title" class="input" placeholder="Title" required />-->
<!--        <input v-model="newPost.body" class="input" placeholder="Body" />-->
<!--        <button class="btn" :disabled="!newPost.authorId">Add</button>-->
<!--      </form>-->
<!--    </section>-->

<!--    <section v-for="user in users" :key="user.id" class="card">-->
<!--      <header class="flex items-baseline gap-2">-->
<!--        <strong>{{ user.name }}</strong>-->
<!--        <span class="text-sm text-stone-500">{{ user.email }}</span>-->
<!--        <button-->
<!--          class="ml-auto text-sm text-red-600 hover:underline"-->
<!--          @click="run(() => api.deleteUser(user.id))"-->
<!--        >-->
<!--          delete-->
<!--        </button>-->
<!--      </header>-->
<!--      <ul class="mt-3 divide-y divide-stone-100">-->
<!--        <li v-for="post in user.posts" :key="post.id" class="flex items-center gap-2 py-1.5">-->
<!--          <label class="flex items-center gap-2">-->
<!--            <input-->
<!--              type="checkbox"-->
<!--              class="size-4 accent-brand"-->
<!--              :checked="post.published"-->
<!--              @change="run(() => api.setPublished(post.id, !post.published))"-->
<!--            />-->
<!--            <span :class="post.published ? 'font-medium' : 'text-stone-600'">{{ post.title }}</span>-->
<!--          </label>-->
<!--          <span-->
<!--            v-if="post.published"-->
<!--            class="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700"-->
<!--          >-->
<!--            published-->
<!--          </span>-->
<!--          <span class="truncate text-sm text-stone-500">{{ post.body }}</span>-->
<!--          <button-->
<!--            class="ml-auto text-stone-400 hover:text-red-600"-->
<!--            aria-label="Delete post"-->
<!--            @click="run(() => api.deletePost(post.id))"-->
<!--          >-->
<!--            ×-->
<!--          </button>-->
<!--        </li>-->
<!--        <li v-if="!user.posts.length" class="py-1.5 text-sm text-stone-400">No posts yet</li>-->
<!--      </ul>-->
<!--    </section>-->
<!--  </main>-->
<!--</template>-->
