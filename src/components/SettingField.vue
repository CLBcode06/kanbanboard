<script setup lang="ts">
import type { Setting } from '@/types/settings.ts'
import { ref } from 'vue'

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
  if (Number.isNaN(n)) return // ignore empty / invalid input

  const { min, max } = setting.value
  let clamped = n
  if (min !== undefined) clamped = Math.max(min, clamped)
  if (max !== undefined) clamped = Math.min(max, clamped)
  update(clamped)
}

function onBoolean(e: Event) {
  update((e.target as HTMLInputElement).checked)
}

const newItem = ref('')
const dragIndex = ref<number | null>(null)

function list(): string[] {
  return setting.value.type === 'stringList' ? setting.value.value : []
}

function addItem() {
  if (setting.value.type !== 'stringList') return
  const item = newItem.value.trim()
  if (!item) return
  if (!setting.value.allowDuplicates && list().includes(item)) return
  update([...list(), item])
  newItem.value = ''
}

function removeItem(i: number) {
  update(list().filter((_, idx) => idx !== i))
}

function editItem(i: number, e: Event) {
  const next = [...list()]
  next[i] = (e.target as HTMLInputElement).value
  update(next)
}

function moveItem(from: number, to: number) {
  const items = [...list()]
  if (to < 0 || to >= items.length || from === to) return
  const [moved] = items.splice(from, 1)
  items.splice(to, 0, moved)
  update(items)
}

function onDrop(to: number) {
  if (dragIndex.value !== null) moveItem(dragIndex.value, to)
  dragIndex.value = null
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

    <div v-else-if="setting.type === 'stringList'" class="string-list">
      <ul v-if="setting.value.length">
        <li
          v-for="(item, i) in setting.value"
          :key="i"
          :class="{ dragging: dragIndex === i }"
          @dragover.prevent
          @drop="onDrop(i)"
        >
          <span
            class="handle"
            draggable="true"
            title="Drag to reorder"
            @dragstart="dragIndex = i"
            @dragend="dragIndex = null"
            >⋮⋮</span
          >

          <input type="text" :value="item" @change="editItem(i, $event)" />

          <button
            type="button"
            :disabled="i === 0"
            aria-label="Move up"
            @click="moveItem(i, i - 1)"
          >
            ↑
          </button>
          <button
            type="button"
            :disabled="i === setting.value.length - 1"
            aria-label="Move down"
            @click="moveItem(i, i + 1)"
          >
            ↓
          </button>
          <button type="button" class="remove" aria-label="Remove" @click="removeItem(i)">✕</button>
        </li>
      </ul>
      <p v-else class="empty">No items yet.</p>

      <div class="add">
        <input
          :id="setting.key"
          v-model="newItem"
          type="text"
          :placeholder="setting.placeholder ?? 'Add an item…'"
          @keydown.enter.prevent="addItem"
        />
        <button type="button" :disabled="!newItem.trim()" @click="addItem">Add</button>
      </div>
    </div>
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

.setting input[type='color'] {
  border: 1px solid #d6d3d1;
  border-radius: 6px;
  height: 100%;
  width: auto;
  aspect-ratio: 1;
  outline: none;
}

.setting input[type='text'],
.setting input[type='email'],
.setting input[type='number'] {
  padding: 0.4rem 0.6rem;
  border: 1px solid #d6d3d1;
  border-radius: 6px;
  font: inherit;
  outline: none;
}

.setting input[type='text'],
.setting input[type='email'] {
  width: 14rem;
}

.setting input[type='number'] {
  width: 6rem;
  text-align: right;
}

.setting input[type='text']:focus,
.setting input[type='email']:focus,
.setting input[type='color']:focus,
.setting input[type='number']:focus {
  border-color: #78716c;
  box-shadow: 0 0 0 3px rgba(120, 113, 108, 0.15);
}

.setting--stacked {
  flex-direction: column;
  align-items: stretch;
}

.string-list ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.string-list li {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.string-list li.dragging {
  opacity: 0.4;
}

.string-list .handle {
  cursor: grab;
  color: #a8a29e;
  user-select: none;
  padding: 0 0.25rem;
}

/* overrides the fixed 14rem width from the general text input rule */
.setting .string-list input[type='text'] {
  flex: 1;
  width: auto;
}

.string-list .add {
  display: flex;
  gap: 0.35rem;
  margin-top: 0.5rem;
}

.string-list button {
  padding: 0.35rem 0.6rem;
  border: 1px solid #d6d3d1;
  border-radius: 6px;
  background: #fff;
  font: inherit;
  cursor: pointer;
}

.string-list button:hover:not(:disabled) {
  background: #f5f5f4;
}

.string-list button:disabled {
  opacity: 0.4;
  cursor: default;
}

.string-list button.remove:hover {
  border-color: #dc2626;
  color: #dc2626;
}

.string-list .empty {
  margin: 0;
  color: #78716c;
  font-size: 0.9rem;
}

.setting input[type='checkbox'] {
  width: 1.1rem;
  height: 1.1rem;
  cursor: pointer;
  accent-color: #1c1917;
}

.setting input.invalid {
  border-color: #dc2626;
}
</style>
