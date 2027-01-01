import { assignments } from '../state/chatAssignments.js'
import type { ProjectRow, SessionRow, Translate } from '../types.js'

/** A chat's current folder: dsh's working directory once moved, else where it started. */
export function cwdOf(row: SessionRow | undefined): string | undefined {
  return row?.projectionValues?.workingDirectory ?? row?.cwd
}

/** Stable empty snapshot so the sidebar group's session hook can run before
 * the app context is ready. */
export const EMPTY_SESSIONS = { byId: {}, all: [] } as const

export function sessionTitle(row: SessionRow, t: Translate): string {
  return row.title?.trim() || t('session.none.title')
}

/** True if cwd is inside the project folder (exact path prefix only — no
 *  basename guessing: a moved/renamed folder is tracked by the explicit
 *  assignment record instead, see `assignments`). */
export function cwdInProject(p: ProjectRow, cwd: string | undefined): boolean {
  if (!cwd || !p.path) return false
  return cwd === p.path || cwd.startsWith(p.path + '/')
}

/** Does this chat belong to the project: the explicit move record wins, else
 *  the chat's current folder must sit inside the project folder. */
export function chatInProject(p: ProjectRow, row: SessionRow): boolean {
  const a = assignments.get(row.id)
  if (a !== undefined) return a === p.slug
  return cwdInProject(p, cwdOf(row))
}

/** Real chats (not empty drafts or subagents) that belong to the project. */
export function sessionsFor(project: ProjectRow | null, all: SessionRow[]): SessionRow[] {
  if (!project) return []
  return all
    .filter(r => !r.blank && r.origin !== 'subagent')
    .filter(r => chatInProject(project, r))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

/** The project a session belongs to: explicit move record first, then cwd. */
export function projectOfSession(projects: readonly ProjectRow[], row: SessionRow | undefined): ProjectRow | undefined {
  if (!row) return undefined
  const a = assignments.get(row.id)
  if (a !== undefined) return projects.find(p => p.slug === a)
  const cwd = cwdOf(row)
  return cwd ? projects.find(p => cwdInProject(p, cwd)) : undefined
}

/** Last activity: newest chat in the project, else creation time. */
export function lastActive(p: ProjectRow, all: SessionRow[]): number {
  return Math.max(new Date(p.createdAt).getTime() || 0, ...sessionsFor(p, all).map(r => r.updatedAt))
}
