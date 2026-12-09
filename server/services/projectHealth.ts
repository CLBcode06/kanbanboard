
import { eq, inArray } from 'drizzle-orm'
import { db } from '../db/index.ts'
import { projects } from '../db/schema/projects.ts'
import { issueBlockers } from '../db/schema/issueBlockers.ts'

const DONE_COLUMN_NAME = 'done'
const ACTIVITY_WINDOW_DAYS = 7

export type ProjectHealthStatus =
    | 'healthy'
    | 'at-risk'
    | 'critical'
    | 'not-enough-data'

export type ProjectHealth = {
    projectId: string
    projectName: string
    score: number | null
    status: ProjectHealthStatus
    totalIssues: number
    completedIssues: number
    overdueIssues: number
    blockedIssues: number
    recentlyCreatedIssues: number
    factors: {
        completion: number
        deadlines: number
        blockers: number
        activity: number
    }
}

function getHealthStatus(score: number): ProjectHealthStatus {
    if (score >= 80) return 'healthy'
    if (score >= 50) return 'at-risk'
    return 'critical'
}

export async function calculateProjectHealth(
    projectId: string,
): Promise<ProjectHealth | null> {
    const project = await db.query.projects.findFirst({
        where: eq(projects.id, projectId),
        with: {
            columns: {
                with: {
                    issues: true,
                },
            },
        },
    })

    if (!project) return null

    const allIssues = project.columns.flatMap((column) =>
        (column.issues ?? []).map((issue) => ({
            ...issue,
            isDone: column.name.trim().toLowerCase() === DONE_COLUMN_NAME,
        })),
    )

    const totalIssues = allIssues.length

    if (totalIssues === 0) {
        return {
            projectId: project.id,
            projectName: project.name,
            score: null,
            status: 'not-enough-data',
            totalIssues: 0,
            completedIssues: 0,
            overdueIssues: 0,
            blockedIssues: 0,
            recentlyCreatedIssues: 0,
            factors: {
                completion: 0,
                deadlines: 0,
                blockers: 0,
                activity: 0,
            },
        }
    }

    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())

    const activityStart = new Date(now)
    activityStart.setDate(activityStart.getDate() - ACTIVITY_WINDOW_DAYS)

    const completedIssues = allIssues.filter((issue) => issue.isDone).length
    const activeIssues = allIssues.filter((issue) => !issue.isDone)

    const overdueIssues = activeIssues.filter((issue) => {
        if (!issue.dueDate) return false

        const dueDate = new Date(issue.dueDate)
        if (Number.isNaN(dueDate.getTime())) return false

        dueDate.setHours(0, 0, 0, 0)
        return dueDate < today
    }).length

    const issuesWithDeadlines = activeIssues.filter(
        (issue) => issue.dueDate && !Number.isNaN(new Date(issue.dueDate).getTime()),
    )

    const recentlyCreatedIssues = allIssues.filter((issue) => {
        const createdAt = new Date(issue.createdAt)
        return (
            !Number.isNaN(createdAt.getTime()) &&
            createdAt >= activityStart &&
            createdAt <= now
        )
    }).length

    const issueIds = allIssues.map((issue) => issue.id)

    let blockedIssues = 0

    if (issueIds.length > 0) {
        const blockedRows = await db
            .selectDistinct({ blockedId: issueBlockers.blockedId })
            .from(issueBlockers)
            .where(inArray(issueBlockers.blockedId, issueIds))

        blockedIssues = blockedRows.length
    }

    // Completion: up to 40 points.
    const completionPoints = (completedIssues / totalIssues) * 40

    // Deadlines: up to 30 points.
    // Issues without due dates are excluded from this calculation.
    // If no active issues have deadlines, award neutral full points.
    const deadlinePoints =
        issuesWithDeadlines.length === 0
            ? 30
            : ((issuesWithDeadlines.length - overdueIssues) /
                issuesWithDeadlines.length) *
            30

    // Blockers: up to 20 points.
    const blockerPoints = ((totalIssues - blockedIssues) / totalIssues) * 20

    // Activity: up to 10 points.
    const activityPoints = (recentlyCreatedIssues / totalIssues) * 10

    const score = Math.round(
        completionPoints + deadlinePoints + blockerPoints + activityPoints,
    )

    return {
        projectId: project.id,
        projectName: project.name,
        score,
        status: getHealthStatus(score),
        totalIssues,
        completedIssues,
        overdueIssues,
        blockedIssues,
        recentlyCreatedIssues,
        factors: {
            completion: Math.round(completionPoints),
            deadlines: Math.round(deadlinePoints),
            blockers: Math.round(blockerPoints),
            activity: Math.round(activityPoints),
        },
    }
}
