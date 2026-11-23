import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import KanbanBoard from '../components/KanbanBoard.vue';
import { api } from '../api';

vi.mock('../api', () => ({
  api: {
    getProject: vi.fn(),
    getColumns: vi.fn(),
    getIssues: vi.fn(),
  },
}));

describe('KanbanBoard.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.getIssues).mockResolvedValue([]);
  });

  it('renders fallback title and default columns when projectId is empty', () => {
    const wrapper = mount(KanbanBoard, {
      props: { projectId: '' },
    });

    expect(api.getProject).not.toHaveBeenCalled();
    expect(wrapper.find('h1').text()).toBe('Untitled Project');

    const headings = wrapper.findAll('h2').map((h) => h.text());
    expect(headings).toEqual(['To Do', 'In Progress', 'In Review', 'Done']);
  });

  it('fetches project and renders columns sorted by position', async () => {
    vi.mocked(api.getProject).mockResolvedValue({
      id: 'proj-1',
      name: 'Sprint 1',
      ownerId: '1',
      createdAt: '',
      updatedAt: '',
      columns: [
        { id: 'c2', name: 'Done', projectId: 'proj-1', position: 2, createdAt: '' },
        { id: 'c0', name: 'Backlog', projectId: 'proj-1', position: 0, createdAt: '' },
        { id: 'c1', name: 'Doing', projectId: 'proj-1', position: 1, createdAt: '' },
      ],
    });

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'proj-1' },
    });

    await flushPromises();

    expect(api.getProject).toHaveBeenCalledWith('proj-1');
    expect(wrapper.find('h1').text()).toBe('Sprint 1');

    const headings = wrapper.findAll('h2').map((h) => h.text());
    expect(headings).toEqual(['Backlog', 'Doing', 'Done']);
  });

  it('displays an error message if fetching the project fails', async () => {
    vi.mocked(api.getProject).mockRejectedValue(new Error('Project not found'));

    const wrapper = mount(KanbanBoard, {
      props: { projectId: 'missing-id' },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('Project not found');
  });
});