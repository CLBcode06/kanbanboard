<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { api } from './api'
import AppFooter from './components/layout/AppFooter.vue'
import AppNavbar from './components/layout/AppNavbar.vue'
import type { UserWithPosts } from '../server/db/schema'
import KanbanBoard from './components/KanbanBoard.vue'

const users = ref<UserWithPosts[]>([])
const error = ref('')

const newUser = reactive({
  firstName: '',
  lastName: '',
  email: '',
  password: '',
})

const newPost = reactive({
  title: '',
  body: '',
  authorId: '',
})

async function load() {
  try {
    users.value = await api.getUsers()
    error.value = ''
  } catch (e) {
    error.value = (e as Error).message
  }
}

async function run(action: () => Promise<unknown>) {
  try {
    await action()
    await load()
  } catch (e) {
    error.value = (e as Error).message
  }
}

function addUser() {
  void run(async () => {
    await api.createUser({ ...newUser })

    newUser.firstName = ''
    newUser.lastName = ''
    newUser.email = ''
    newUser.password = ''
  })
}

function addPost() {
  void run(async () => {
    await api.createPost({ ...newPost })

    newPost.title = ''
    newPost.body = ''
  })
}

onMounted(load)
</script>

<template>
  <AppNavbar />
  <KanbanBoard projectId="" />
    <RouterView />  
  <AppFooter />
</template>
