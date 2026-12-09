<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { Setting } from '@/types/settings'
import SettingField from './SettingField.vue'
import { api } from '@/api.ts'
import { PROJECT_SETTINGS } from '@/../server/db/schema'
import { useRouter } from 'vue-router'

const props = defineProps<{
  projectId: string
}>()

const router = useRouter()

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
    key: 'projectName',
    type: 'string',
    label: 'Project Name',
    value: '',
    placeholder: 'Change your projects name...',
    get: async () => {
      const project = await api.getProject(props.projectId)
      return project.name
    },
    save: async (_name: string) => {
      await api.renameProject(props.projectId, { name: _name })
    },
  },
  {
    ...PROJECT_SETTINGS.overdueColour,
    key: 'overdueColour',
  },
  {
    ...PROJECT_SETTINGS.urgentColour,
    key: 'urgentColour',
  },
  {
    ...PROJECT_SETTINGS.soonColour,
    key: 'soonColour',
  },
  {
    ...PROJECT_SETTINGS.normalColour,
    key: 'normalColour',
  },
  {
    ...PROJECT_SETTINGS.noneColour,
    key: 'noneColour',
  },
  {
    ...PROJECT_SETTINGS.columns,
    key: 'columns',
  },
])

const values = computed(() =>
  Object.fromEntries(settings.value.filter((s) => !s.save).map((s) => [s.key, s.value])),
)

onMounted(() => {
  if (!props.projectId) return

  void run(async () => {
    if (!(await api.getProject(props.projectId))) return
    const projectSettings = await api.getProjectSettings(props.projectId)
    settings.value.forEach((setting) => {
      if (setting.get) {
        void setting.get().then((value) => (setting.value = value))
        return
      }

      if (!projectSettings.hasOwnProperty(setting.key)) return

      setting.value = projectSettings[setting.key]
    })
  })
})

function save() {
  settings.value.filter((s) => s.save).forEach((s) => s.save?.(s.value))
  return run(() => api.updateProjectSettings(props.projectId, values.value))
}
</script>

<template>
  <div class="settings_panel">
    <SettingField
      v-for="(s, i) in settings"
      :key="s.key"
      v-model="settings[i]"
      class="settings_field"
    />

    <button class="back_button" @click="router.push(`/project/${projectId}`)">
      Back to project</button
    ><br />
    <button class="save_button" @click="save">Save</button>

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
  margin-bottom: 10px;
}

.settings_field {
  width: 50%;
  border: solid 1px #888;
}

.back_button {
  padding: 3px 15px;
  background-color: var(--color-brand);
  color: var(--color-text-main);
  border-radius: 15px;
  cursor: pointer;
}

.save_button {
  padding: 3px 15px;
  background-color: var(--color-brand);
  color: var(--color-text-main);
  border-radius: 15px;
  cursor: pointer;
}

.back_button:hover,
.save_button:hover {
  transform: translateY(-2px); /* slight lift */
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
}
</style>
