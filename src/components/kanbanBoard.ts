import { computed, ref, toValue, watch } from 'vue'
import { api, type IssueWithAssignee } from '../api'
import type { Column } from '../../server/db/schema/columns'
import type { Project } from '../../server/db/schema/projects'
import type { Issue } from '../../server/db/schema/issues'
import type { Type } from '../../server/db/schema/types'
import type { Role } from '../../server/db/schema/teamMembers'
import type { AssigneeOption } from './IssueModal.vue'
import { can, type ProjectPermission } from '../../server/services/projectPermissions'
import { PROJECT_SETTINGS, type ProjectSettings } from '../../server/db/schema'
import type { SettingsValues } from '../../server/types/settings'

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
  },
]

const getColumnNames = (
  projectSettings: ProjectSettings | SettingsValues | null,
): string[] | null => {
  if (!projectSettings) return null
  // Accept either the full row ({ settings: {...} }) or just the settings map.
  const row = projectSettings as { settings?: { columns?: unknown }; columns?: unknown }
  const map = row.settings ?? row
  const names = map.columns
  return Array.isArray(names) ? names : null
}

export type ColumnWithIssues = Column & { issues?: IssueWithAssignee[] }

// Sample board for when there's no project: columns come from the default
// "columns" setting, with ids that DEFAULT_ISSUES can point at.
const getDefaultBoard = (): ColumnWithIssues[] =>
  PROJECT_SETTINGS.columns.value.map((name, position) => {
    const id = `default-${position}`
    return {
      id,
      name,
      projectId: '',
      createdAt: '',
      position,
      issues: DEFAULT_ISSUES.filter((issue) => issue.columnId === id).sort(
        (a, b) => a.position - b.position,
      ),
    }
  })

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
  const settings = ref<Record<string, unknown>>({})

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
    return new Set(allIssues.filter((issue) => isIssueMatch(issue, query)).map((issue) => issue.id))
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
      settings.value = {}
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

      // Column names and order come from the project's "columns" setting.
      // Each name is matched to a real column (by name) so its issues can be
      // loaded; if the setting isn't set, fall back to the stored columns.
      const [projectSettings, dbColumns] = await Promise.all([
        // A project with no settings row yet shouldn't break the board.
        api.getProjectSettings(currentProjectId).catch(() => null),
        data.columns ? Promise.resolve(data.columns) : api.getColumns(currentProjectId),
      ])

      settings.value = projectSettings ?? {}

      const columnNames = getColumnNames(projectSettings)
      const normalise = (s: string) => s.trim().toLocaleLowerCase()
      const dbColumnsByName = new Map(dbColumns.map((c) => [normalise(c.name), c]))
      const realColumnIds = new Set(dbColumns.map((c) => c.id))

      let orderedColumns: Column[] = dbColumns
      if (columnNames) {
        const used = new Set<string>()
        orderedColumns = columnNames.map((name, position) => {
          const existing = dbColumnsByName.get(normalise(name))
          if (existing) {
            used.add(existing.id)
            return { ...existing, position }
          }
          return {
            id: `setting-${position}`,
            name,
            projectId: currentProjectId,
            createdAt: '',
            position,
          }
        })
        // Real columns not mentioned in settings go on the end so their issues still show.
        dbColumns
          .filter((c) => !used.has(c.id))
          .forEach((c, i) => orderedColumns.push({ ...c, position: columnNames.length + i }))
      }

      columns.value = await Promise.all(
        orderedColumns.map(async (column) => {
          // Columns that exist only in settings have no issues yet.
          if (!realColumnIds.has(column.id)) return { ...column, issues: [] }
          const colIssues = await api.getIssues(column.id)
          return {
            ...column,
            issues: [...colIssues].sort((a, b) => a.position - b.position),
          }
        }),
      )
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
    settings,
  }
}
