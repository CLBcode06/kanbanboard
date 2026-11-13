import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import type { UserWithPosts } from '../../server/db/schema'
import App from '../App.vue'
import { api } from '../api.ts'

// Replace every API call with a fake: these tests are about the page, not the server
vi.mock('../api', () => ({
  api: {
    getUsers: vi.fn(),
    createUser: vi.fn(),
    deleteUser: vi.fn(),
    createPost: vi.fn(),
    setPublished: vi.fn(),
    deletePost: vi.fn(),
  },
}))

const mocked = vi.mocked(api)

const ada: UserWithPosts = {
  id: 1,
  name: 'Ada',
  email: 'ada@example.com',
  createdAt: '2026-01-01 00:00:00',
  posts: [
    {
      id: 10,
      title: 'Draft post',
      body: 'Work in progress',
      published: false,
      authorId: 1,
      createdAt: '2026-01-01 00:00:00',
    },
    {
      id: 11,
      title: 'Live post',
      body: '',
      published: true,
      authorId: 1,
      createdAt: '2026-01-01 00:00:00',
    },
  ],
}
const grace: UserWithPosts = {
  id: 2,
  name: 'Grace',
  email: 'grace@example.com',
  createdAt: '2026-01-01 00:00:00',
  posts: [],
}

/** Pick an author in the "Add post" dropdown by their name */
async function pickAuthor(form: VueWrapper | DOMWrapper<Element>, name: string) {
  const select = form.find<HTMLSelectElement>('select')
  const option = select.findAll('option').find((o) => o.text() === name)!
  ;(option.element as HTMLOptionElement).selected = true
  await select.trigger('change')
}

async function mountApp(users: UserWithPosts[] = [ada, grace]) {
  mocked.getUsers.mockResolvedValue(users)
  const wrapper = mount(App)
  await flushPromises() // wait for the onMounted load()
  return wrapper
}

beforeEach(() => {
  vi.resetAllMocks()
  mocked.deleteUser.mockResolvedValue(undefined)
  mocked.deletePost.mockResolvedValue(undefined)
})

describe('loading', () => {
  it('loads users when the page opens', async () => {
    await mountApp()
    expect(mocked.getUsers).toHaveBeenCalledTimes(1)
  })

  it('shows every user with their email', async () => {
    const wrapper = await mountApp()

    expect(wrapper.text()).toContain('Ada')
    expect(wrapper.text()).toContain('ada@example.com')
    expect(wrapper.text()).toContain('Grace')
    expect(wrapper.text()).toContain('grace@example.com')
  })

  it("shows each user's posts, and 'No posts yet' for users without any", async () => {
    const wrapper = await mountApp()
    const cards = wrapper.findAll('section.card')
    // [0] = add user form, [1] = add post form, [2] = Ada, [3] = Grace
    const adaCard = cards[2]
    const graceCard = cards[3]

    expect(adaCard.text()).toContain('Draft post')
    expect(adaCard.text()).toContain('Live post')
    expect(adaCard.text()).toContain('Work in progress')
    expect(adaCard.text()).not.toContain('No posts yet')
    expect(graceCard.text()).toContain('No posts yet')
  })

  it('shows a "published" badge only on published posts', async () => {
    const wrapper = await mountApp()
    const items = wrapper.findAll('li').filter((li) => li.text().includes('post'))
    const draft = items.find((li) => li.text().includes('Draft post'))!
    const live = items.find((li) => li.text().includes('Live post'))!

    expect(draft.text()).not.toContain('published')
    expect(live.text()).toContain('published')
  })

  it('ticks the checkbox for published posts only', async () => {
    const wrapper = await mountApp()
    const boxes = wrapper.findAll<HTMLInputElement>('input[type="checkbox"]')

    expect(boxes.map((b) => b.element.checked)).toEqual([false, true])
  })

  it('hides the "Add post" form until at least one user exists', async () => {
    const wrapper = await mountApp([])

    expect(wrapper.text()).toContain('Add user')
    expect(wrapper.text()).not.toContain('Add post')
  })

  it('shows an error message when loading fails', async () => {
    mocked.getUsers.mockRejectedValue(new Error('Request failed (500)'))
    const wrapper = mount(App)
    await flushPromises()

    expect(wrapper.text()).toContain('Request failed (500)')
  })
})

describe('adding a user', () => {
  async function fillAndSubmit(wrapper: Awaited<ReturnType<typeof mountApp>>) {
    const form = wrapper.findAll('form')[0]
    await form.find('input[placeholder="Name"]').setValue('Linus')
    await form.find('input[placeholder="Email"]').setValue('linus@example.com')
    await form.trigger('submit')
    await flushPromises()
  }

  it('sends the name and email to the API', async () => {
    mocked.createUser.mockResolvedValue({ ...grace, id: 3 })
    const wrapper = await mountApp()

    await fillAndSubmit(wrapper)

    expect(mocked.createUser).toHaveBeenCalledWith({ name: 'Linus', email: 'linus@example.com' })
  })

  it('clears the form and reloads the list afterwards', async () => {
    mocked.createUser.mockResolvedValue({ ...grace, id: 3 })
    const wrapper = await mountApp()

    await fillAndSubmit(wrapper)

    const form = wrapper.findAll('form')[0]
    expect(form.find<HTMLInputElement>('input[placeholder="Name"]').element.value).toBe('')
    expect(form.find<HTMLInputElement>('input[placeholder="Email"]').element.value).toBe('')
    expect(mocked.getUsers).toHaveBeenCalledTimes(2) // on mount + after adding
  })

  it("shows the API's error (e.g. duplicate email) and keeps what was typed", async () => {
    mocked.createUser.mockRejectedValue(new Error('That email is already in use'))
    const wrapper = await mountApp()

    await fillAndSubmit(wrapper)

    expect(wrapper.text()).toContain('That email is already in use')
    const form = wrapper.findAll('form')[0]
    expect(form.find<HTMLInputElement>('input[placeholder="Email"]').element.value).toBe(
      'linus@example.com',
    )
  })
})

describe('adding a post', () => {
  it('disables the Add button until an author is picked', async () => {
    const wrapper = await mountApp()
    const form = wrapper.findAll('form')[1]
    const button = form.find('button')

    expect(button.attributes('disabled')).toBeDefined()

    await pickAuthor(form, 'Grace')

    expect(button.attributes('disabled')).toBeUndefined()
  })

  it('lists every user as a possible author', async () => {
    const wrapper = await mountApp()
    const options = wrapper.findAll('form')[1].findAll('option')

    expect(options.map((o) => o.text())).toEqual(['Author…', 'Ada', 'Grace'])
  })

  it('sends author (as a number), title and body to the API, then clears title and body', async () => {
    mocked.createPost.mockResolvedValue(ada.posts[0])
    const wrapper = await mountApp()
    const form = wrapper.findAll('form')[1]

    await pickAuthor(form, 'Grace')
    await form.find('input[placeholder="Title"]').setValue('New post')
    await form.find('input[placeholder="Body"]').setValue('Some text')
    await form.trigger('submit')
    await flushPromises()

    expect(mocked.createPost).toHaveBeenCalledWith({
      authorId: 2,
      title: 'New post',
      body: 'Some text',
    })
    expect(form.find<HTMLInputElement>('input[placeholder="Title"]').element.value).toBe('')
    expect(form.find<HTMLInputElement>('input[placeholder="Body"]').element.value).toBe('')
    expect(mocked.getUsers).toHaveBeenCalledTimes(2)
  })
})

describe('changing and deleting', () => {
  it('publishes a draft when its checkbox is ticked', async () => {
    mocked.setPublished.mockResolvedValue({ ...ada.posts[0], published: true })
    const wrapper = await mountApp()

    await wrapper.findAll('input[type="checkbox"]')[0].trigger('change')
    await flushPromises()

    expect(mocked.setPublished).toHaveBeenCalledWith(10, true)
    expect(mocked.getUsers).toHaveBeenCalledTimes(2)
  })

  it('unpublishes a live post when its checkbox is unticked', async () => {
    mocked.setPublished.mockResolvedValue({ ...ada.posts[1], published: false })
    const wrapper = await mountApp()

    await wrapper.findAll('input[type="checkbox"]')[1].trigger('change')
    await flushPromises()

    expect(mocked.setPublished).toHaveBeenCalledWith(11, false)
  })

  it('deletes a post with the × button', async () => {
    const wrapper = await mountApp()

    await wrapper.findAll('button[aria-label="Delete post"]')[0].trigger('click')
    await flushPromises()

    expect(mocked.deletePost).toHaveBeenCalledWith(10)
    expect(mocked.getUsers).toHaveBeenCalledTimes(2)
  })

  it('deletes a user with the delete button', async () => {
    const wrapper = await mountApp()
    const deleteButtons = wrapper.findAll('button').filter((b) => b.text() === 'delete')

    await deleteButtons[1].trigger('click') // Grace
    await flushPromises()

    expect(mocked.deleteUser).toHaveBeenCalledWith(2)
    expect(mocked.getUsers).toHaveBeenCalledTimes(2)
  })

  it('shows the error and does not reload when a delete fails', async () => {
    mocked.deletePost.mockRejectedValue(new Error('Request failed (500)'))
    const wrapper = await mountApp()

    await wrapper.findAll('button[aria-label="Delete post"]')[0].trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Request failed (500)')
    expect(mocked.getUsers).toHaveBeenCalledTimes(1)
  })
})
