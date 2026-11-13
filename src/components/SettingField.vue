<script setup lang="ts">
import type { Setting } from '../types/settings.ts'

const setting = defineModel<Setting>({ required: true })

function update(value: Setting['value']) {
  setting.value = { ...setting.value, value } as Setting
}

function onString(e: Event) {
  update((e.target as HTMLInputElement).value)
}

function onInt(e: Event) {
  if (setting.value.type !== 'int') return
  const n = parseInt((e.target as HTMLInputElement).value, 10)
  if (Number.isNaN(n)) return  // ignore empty / invalid input

  const { min, max } = setting.value
  let clamped = n
  if (min !== undefined) clamped = Math.max(min, clamped)
  if (max !== undefined) clamped = Math.min(max, clamped)
  update(clamped)
}

function onBoolean(e: Event) {
  update((e.target as HTMLInputElement).checked)
}
</script>

<template>
  <div class="setting">
    <label :for="setting.key">{{ setting.label }}</label>

    <input
        v-if="setting.type === 'string'"
        :id="setting.key"
        type="text"
        :value="setting.value"
        :placeholder="setting.placeholder"
        @input="onString"
    />

    <input
        v-else-if="setting.type === 'int'"
        :id="setting.key"
        type="number"
        :value="setting.value"
        :min="setting.min"
        :max="setting.max"
        :step="setting.step ?? 1"
        @change="onInt"
    />

    <input
        v-else-if="setting.type === 'boolean'"
        :id="setting.key"
        type="checkbox"
        :checked="setting.value"
        @change="onBoolean"
    />
  </div>
</template>

<style scoped>
.setting {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: 0.25rem 1rem;
  align-items: center;
  margin-bottom: 0.75rem;
}
.setting small {
  grid-column: 2;
  color: #888;
}
</style>