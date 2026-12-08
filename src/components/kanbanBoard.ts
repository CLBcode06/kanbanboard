import { ref, computed, toValue, watch } from 'vue'
import { api, type IssueWithAssignee } from '../api'
import type { Column } from '../../server/db/schema/columns'
import type { Project } from '../../server/db/schema/projects'
import type { Issue } from '../../server/db/schema/issues'
import type { Type } from '../../server/db/schema/types'
import type { Role } from '../../server/db/schema/teamMembers'
import type { AssigneeOption } from './IssueModal.vue'
import { can, type ProjectPermission } from '../../server/services/projectPermissions'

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
    importanceWeight: 'medium',
    position: 0,
    typeId: 'bug',
    dueDate: null,
    assigneeId: null,
    tool: 'Not Selected',
  },
  {
    id: 'default-1',
    name: 'Sample Issue 2',
    description: 'This is another sample issue.',
    context: '',
    columnId: 'default-2',
    createdAt: '',
    updatedAt: '',
    importanceWeight: 'medium',
    position: 0,
    typeId: 'feature',
    dueDate: null,
    assigneeId: null,
    tool: 'Not Selected',
  },
]

const DEFAULT_ISSUE_TYPES: Type[] = [
  {
    id: 'feature',
    title: 'Feature',
    projectId: '',
    colourHex: 0x00ff00,
  },
  {
    id: 'bug',
    title: 'Bug',
    projectId: '',
    colourHex: 0xff0000,
  }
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
  const types = ref<Type[]>(DEFAULT_ISSUE_TYPES)
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const projectAssignees = ref<AssigneeOption[]>([])

  // The authenticated user's role in the project (undefined while loading or
  // when the project is not accessible). The backend enforces permissions on
  // every request; this only decides what the UI offers.
  const role = ref<Role | undefined>(undefined)
  const canDo = (permission: ProjectPermission) => can(role.value, permission)

  // When the project's real issue types cannot be loaded, the board shows this
  // error and issue creation is blocked (an empty type list can't be submitted).
  const typesError = ref<string | null>(null)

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
    if (!currentProjectId) {
      // The placeholder types are only for the sample board (projectId '');
      // real projects always use the types fetched from the backend.
      columns.value = getDefaultBoard()
      types.value = DEFAULT_ISSUE_TYPES
      typesError.value = null
      role.value = undefined
      return
    }

    isLoading.value = true
    error.value = null
    try {
      const data = await api.getProject(currentProjectId)
      project.value = data
      role.value = data.role

      // Real issue types from GET /api/types/:projectId. On failure the type
      // list stays empty so no invalid type id can ever be submitted.
      try {
        types.value = await api.getTypes(currentProjectId)
        typesError.value = null
      } catch (err) {
        types.value = []
        typesError.value = err instanceof Error ? err.message : 'Failed to load issue types'
      }

      // The assignee dropdown only ever lists current project members.
      try {
        const members = await api.getProjectMembers(currentProjectId)
        projectAssignees.value = members.map((m) => ({
          id: m.userId,
          name: `${m.firstName} ${m.lastName}`.trim(),
        }))
      } catch {
        projectAssignees.value = []
      }

      // Use nested columns if GET /api/projects/:id returns them, otherwise fetch via /api/columns/:id
      const rawColumns = data.columns ?? (await api.getColumns(currentProjectId))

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
    types,
    typesError,
    projectAssignees,
    isLoading,
    error,
    fetchBoard,
    project,
    role,
    canDo,
  }
}
