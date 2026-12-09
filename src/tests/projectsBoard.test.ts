import { reactive } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ProjectBoardView from '../views/ProjectBoard.vue'

const mockRoute = reactive<{ params: { projectId?: string | string[] } }>({
  params: {},
})

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
}))

describe('ProjectBoardView.vue', () => {
  beforeEach(() => {
    mockRoute.params = {}
  })

  function mountView() {
    return mount(ProjectBoardView, {
      global: {
        stubs: {
          KanbanBoard: {
            props: ['projectId'],
            template: '<div class="kanban-board-stub" :data-project-id="projectId" />',
          },
        },
      },
    })
  }

  it('passes string projectId from route params to KanbanBoard', () => {
    mockRoute.params = { projectId: 'proj-123' }
    const wrapper = mountView()

    const board = wrapper.find('.kanban-board-stub')
    expect(board.exists()).toBe(true)
    expect(board.attributes('data-project-id')).toBe('proj-123')
  })

  it('uses the first element when route.params.projectId is an array', () => {
    mockRoute.params = { projectId: ['proj-first', 'proj-second'] }
    const wrapper = mountView()

    expect(wrapper.find('.kanban-board-stub').attributes('data-project-id')).toBe('proj-first')
  })

  it('falls back to empty string when route.params.projectId is an empty array or undefined', () => {
    mockRoute.params = { projectId: [] }
    const wrapperEmptyArray = mountView()
    expect(wrapperEmptyArray.find('.kanban-board-stub').attributes('data-project-id')).toBe('')

    mockRoute.params = {}
    const wrapperUndefined = mountView()
    expect(wrapperUndefined.find('.kanban-board-stub').attributes('data-project-id')).toBe('')
  })

  it('reactively updates KanbanBoard projectId when route params change', async () => {
    mockRoute.params = { projectId: 'proj-1' }
    const wrapper = mountView()

    expect(wrapper.find('.kanban-board-stub').attributes('data-project-id')).toBe('proj-1')

    mockRoute.params.projectId = 'proj-2'
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.kanban-board-stub').attributes('data-project-id')).toBe('proj-2')
  })
})
