import { ref, computed, toValue, watch } from 'vue'
import { api, type IssueWithAssignee } from '../api'
import type { Column } from '../../server/db/schema/columns'
import type { Project } from '../../server/db/schema/projects'
import type { Issue } from '../../server/db/schema/issues'

const DEFAULT_COLUMNS: Column[] = [
  { id: 'default-0', name: 'To Do', projectId: '', createdAt: '', position: 0 },
  { id: 'default-1', name: 'In Progress', projectId: '', createdAt: '', position: 1 },
  { id: 'default-2', name: 'In Review', projectId: '', createdAt: '', position: 2 },
  { id: 'default-3', name: 'Done', projectId: '', createdAt: '', position: 3 },
]

const DEFAULT_ISSUES: Issue[] = [
  {
    id: 'default-0',
    name: 'Sample Issue 1',
    description: 'This is a sample issue.',
    context: '',
    columnId: 'default-0',
    createdAt: '',
    updatedAt: '',
    importanceWeight: 0,
    position: 0,
    typeId: '',
    dueDate: null,
    assigneeId: null,
  },
  {
    id: 'default-1',
    name: 'Sample Issue 2',
    description: 'This is another sample issue.',
    context: '',
    columnId: 'default-2',
    createdAt: '',
    updatedAt: '',
    importanceWeight: 0,
    position: 1,
    typeId: '',
    dueDate: null,
    assigneeId: null,
  },
]

export type ColumnWithIssues = Column & { issues?: IssueWithAssignee[] }

const getDefaultBoard = (): ColumnWithIssues[] =>
  DEFAULT_COLUMNS.map((col) => ({
    ...col,
    issues: DEFAULT_ISSUES.filter((issue) => issue.columnId === col.id).sort(
      (a, b) => a.position - b.position,
    ),
  }))

const getAssigneeName = (issue: IssueWithAssignee): string => {
  const assignee = issue.assignee
  if (!assignee) return ''
  return `${assignee.firstName} ${assignee.lastName}`.trim()
}

// Case-insensitive partial match against an issue's title, description and
// the name of its assigned user.
const isIssueMatch = (issue: IssueWithAssignee, query: string): boolean =>
  issue.name.toLocaleLowerCase().includes(query) ||
  issue.description.toLocaleLowerCase().includes(query) ||
  getAssigneeName(issue).toLocaleLowerCase().includes(query)

export function useKanbanBoard(projectId: string | (() => string)) {
  const project = ref<Project | null>(null)
  const columns = ref<ColumnWithIssues[]>(getDefaultBoard())
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // Search state. Empty (or whitespace-only) query means "no search active".
  const searchQuery = ref('')
  const normalizedQuery = computed(() => searchQuery.value.trim().toLocaleLowerCase())
  const isSearchActive = computed(() => normalizedQuery.value !== '')

  const sortedColumns = computed(() =>
    [...columns.value].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
  )

  // Ids of the issues that match the current query (empty when inactive).
  const searchMatchIds = computed(() => {
    const query = normalizedQuery.value
    if (!query) return new Set<string>()
    const allIssues = sortedColumns.value.flatMap((column) => column.issues ?? [])
    return new Set(
      allIssues.filter((issue) => isIssueMatch(issue, query)).map((issue) => issue.id),
    )
  })

  // Columns as rendered: while a search is active, matching issues are moved
  // to the top of their column (relative order preserved within both groups).
  // This is display-only: `columns` keeps the stored order, so clearing the
  // search restores the board exactly and nothing is persisted.
  const displayColumns = computed(() => {
    if (!isSearchActive.value) return sortedColumns.value
    const matchIds = searchMatchIds.value
    return sortedColumns.value.map((column) => {
      const columnIssues = column.issues ?? []
      return {
        ...column,
        issues: [
          ...columnIssues.filter((issue) => matchIds.has(issue.id)),
          ...columnIssues.filter((issue) => !matchIds.has(issue.id)),
        ],
      }
    })
  })

  const fetchBoard = async () => {
    const currentProjectId = toValue(projectId)
    if (!currentProjectId) return

    isLoading.value = true
    error.value = null
    try {
      const data = await api.getProject(currentProjectId)
      project.value = data

      const rawColumns = (data.columns ?? []) as Column[]
      const columnsWithIssues: ColumnWithIssues[] = await Promise.all(
        rawColumns.map(async (column) => {
          const colIssues = await api.getIssues(column.id)
          return {
            ...column,
            issues: [...colIssues].sort((a, b) => a.position - b.position),
          }
        }),
      )
      columns.value = columnsWithIssues
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load board'
    } finally {
      isLoading.value = false
    }
  }

  watch(() => toValue(projectId), fetchBoard, { immediate: true })

  return {
    sortedColumns,
    displayColumns,
    searchQuery,
    isSearchActive,
    searchMatchIds,
    isLoading,
    error,
    fetchBoard,
    project,
  }
}
