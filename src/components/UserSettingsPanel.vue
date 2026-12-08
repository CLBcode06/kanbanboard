<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { Setting } from '@/types/settings'
import SettingField from './SettingField.vue'
import { api } from '@/api.ts'
import { USER_SETTINGS } from '@/../server/db/schema'
import { currentUser } from '../stores/auth'

// The authenticated user comes from the shared auth store (see App.vue).
const userId = computed(() => currentUser.value?.id ?? '')

const error = ref('')

async function run(action: () => Promise<unknown>) {
  try {
    error.value = ''
    await action()
  } catch (e) {
    error.value = (e as Error).message
  }
}

const settings = ref<Setting[]>([
  {
    key: 'email',
    label: 'Email',
    type: 'email',
    value: '',
    placeholder: 'Update your email',
    get: async () => currentUser.value?.email ?? '',
    save: async (_username: string) => {
      //TODO: save username
    },
  },
  {
    key: 'test-colour',
    label: 'Test colour',
    type: 'colour',
    value: '#d0a21c',
  },
  {
    key: 'test-colour',
    label: 'Test colour',
    type: 'colour',
    value: '#d0a21c',
  },
  {
    ...USER_SETTINGS.darkMode,
    key: 'darkMode',
  },
])

const values = computed(() =>
  Object.fromEntries(settings.value.filter((s) => !s.save).map((s) => [s.key, s.value])),
)

onMounted(() => {
  // Personal settings are private. Skip the request entirely for signed-out
  // visitors so the public Settings page doesn't trigger a 401/404.
  if (!currentUser.value) return

  run(async () => {
    const userSettings = await api.getUserSettings(userId.value)
    settings.value.forEach(setting => {
      if(setting.get) {
        setting.get().then(value => setting.value = value)
        return
      }

      if(!userSettings.hasOwnProperty(setting.key)) return
      setting.value = userSettings[setting.key]
    })
  })
})

function save() {
  settings.value.filter((s) => s.save).forEach((s) => s.save?.(s.value))
  return run(() => api.updateUserSettings(userId.value, values.value))
}
</script>

<template>
  <div class="settings_panel">
    <SettingField
      class="settings_field"
      v-for="(s, i) in settings"
      :key="s.key"
      v-model="settings[i]"
    />

    <button class="save_button" :disabled="!currentUser" @click="save">Save</button>

    <p v-if="error" class="text-red-700">{{ error }}</p>
  </div>
</template>

<style scoped>
.settings_panel {
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  margin-top: 10px;
}

.settings_field {
  width: 50%;
  border: solid 1px #888;
}

.save_button {
  padding: 3px 15px;
  background-color: darkred;
  border-radius: 15px;
  cursor: pointer;
}

.save_button:hover {
  transform: translateY(-2px); /* slight lift */
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
}
</style>
