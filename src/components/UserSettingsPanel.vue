<script setup lang="ts">
import { ref, computed } from 'vue'
import type { Setting } from '../types/settings'
import SettingField from './SettingField.vue'
import {api} from "../api.ts";
import {run} from "vue-tsc";

const settings = ref<Setting[]>([
  { key: 'username', label: 'Username', type: 'string', value: '', placeholder: 'Enter a name' },
  { key: 'darkMode', label: 'Dark mode', type: 'boolean', value: false },
])

const values = computed(() =>
    Object.fromEntries(settings.value.map(s => [s.key, s.value]))
)

const emit = defineEmits<{ save: [values: Record<string, Setting['value']>] }>()
</script>

<template>
  <SettingField
      v-for="(s, i) in settings"
      :key="s.key"
      v-model="settings[i]"
  />

  <button @click="run(() => api.updateUserSettings(settings))">Save</button>

  <pre>{{ values }}</pre>
</template>