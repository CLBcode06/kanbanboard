import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import IssueLinkPicker, { type IssueLinkOption } from '../components/IssueLinkPicker.vue'

const OPTIONS: IssueLinkOption[] = [
  { id: 'a', name: 'Login form' },
  { id: 'b', name: 'DB schema' },
  { id: 'c', name: 'Deploy' },
]

/** Mounts the picker with v-model wired up, so updates flow back into the props. */
function render(selected: string[], { options = OPTIONS, disabled = false } = {}) {
  const wrapper = mount(IssueLinkPicker, {
    props: {
      label: 'Blocked by',
      options,
      disabled,
      modelValue: selected,
      'onUpdate:modelValue': (value: string[]) => wrapper.setProps({ modelValue: value }),
    },
  })
  return wrapper
}

const chipNames = (wrapper: ReturnType<typeof render>) =>
  wrapper.findAll('li').map((li) => li.find('span').text())

const optionNames = (wrapper: ReturnType<typeof render>) =>
  wrapper.findAll('option').map((option) => option.text())

describe('IssueLinkPicker', () => {
  it('shows a chip for each selected issue, in the order picked', () => {
    const wrapper = render(['c', 'a'])

    expect(chipNames(wrapper)).toEqual(['Deploy', 'Login form'])
  })

  it('shows the raw ID for a selected issue that is not in the options', () => {
    const wrapper = render(['missing'])

    expect(chipNames(wrapper)).toEqual(['missing'])
  })

  it('adds the picked issue and resets the dropdown', async () => {
    const wrapper = render(['a'])
    const select = wrapper.get('select')

    await select.setValue('b')

    expect(wrapper.props('modelValue')).toEqual(['a', 'b'])
    expect((select.element as HTMLSelectElement).value).toBe('')
  })

  it('removes an issue when its ✕ is clicked', async () => {
    const wrapper = render(['a', 'b'])

    await wrapper.get('button[aria-label="Remove Login form"]').trigger('click')

    expect(wrapper.props('modelValue')).toEqual(['b'])
  })

  it('only offers issues that are not already selected', () => {
    const wrapper = render(['a'])

    expect(optionNames(wrapper)).toEqual(['Add issue...', 'DB schema', 'Deploy'])
  })

  it('disables the dropdown when there is nothing left to add', () => {
    const wrapper = render(['a', 'b', 'c'])
    const select = wrapper.get('select')

    expect(select.attributes('disabled')).toBeDefined()
    expect(optionNames(wrapper)).toEqual(['No issues to add'])
  })

  it('is read-only when disabled: no ✕ buttons and no dropdown', () => {
    const wrapper = render(['a'], { disabled: true })

    expect(chipNames(wrapper)).toEqual(['Login form'])
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.find('select').exists()).toBe(false)
  })

  it('shows "None" when disabled with nothing selected', () => {
    const wrapper = render([], { disabled: true })

    expect(wrapper.text()).toContain('None')
    expect(wrapper.find('ul').exists()).toBe(false)
  })
})
