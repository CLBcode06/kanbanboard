<script setup lang="ts">
import type { Setting } from '@/types/settings.ts'
import {ref} from "vue";

const setting = defineModel<Setting>({ required: true })

function update(value: Setting['value']) {
  setting.value = { ...setting.value, value } as Setting
}

function onString(e: Event) {
  update((e.target as HTMLInputElement).value)
}

const emailInvalid = ref(false)
function onEmail(e: Event) {
  const input = e.target as HTMLInputElement
  emailInvalid.value = !input.validity.valid && input.value !== ''
  if (input.validity.valid) update(input.value)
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
        v-else-if="setting.type === 'email'"
        :id="setting.key"
        type="email"
        autocomplete="email"
        :value="setting.value"
        :placeholder="setting.placeholder ?? 'name@example.com'"
        :class="{ invalid: emailInvalid }"
        @input="onEmail"
    />

    <input
        v-else-if="setting.type === 'colour'"
        :id="setting.key"
        type="color"
        :value="setting.value"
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
  margin-bottom: 0.5rem;
  background: #fff;
  border: 1px solid #e7e5e4;
  border-radius: 8px;
}

.setting label {
  font-weight: 500;
  color: #1c1917;
}

.setting small {
  display: block;
  font-size: 0.85rem;
  color: #78716c;
}

.setting input[type="color"] {
  border: 1px solid #d6d3d1;
  border-radius: 6px;
  height: 100%;
  width: auto;
  aspect-ratio: 1;
  outline: none;
}

.setting input[type="text"],
.setting input[type="email"],
.setting input[type="number"] {
  padding: 0.4rem 0.6rem;
  border: 1px solid #d6d3d1;
  border-radius: 6px;
  font: inherit;
  outline: none;
}

.setting input[type="text"],
.setting input[type="email"] {
  width: 14rem;
}

.setting input[type="number"] {
  width: 6rem;
  text-align: right;
}

.setting input[type="text"]:focus,
.setting input[type="email"]:focus,
.setting input[type="color"]:focus,
.setting input[type="number"]:focus {
  border-color: #78716c;
  box-shadow: 0 0 0 3px rgba(120, 113, 108, 0.15);
}

.setting input[type="checkbox"] {
  width: 1.1rem;
  height: 1.1rem;
  cursor: pointer;
  accent-color: #1c1917;
}

.setting input.invalid {
  border-color: #dc2626;
}
</style>