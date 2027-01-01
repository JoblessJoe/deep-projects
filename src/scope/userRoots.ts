// Which projects root a request or an agent works on.
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

export function projectsRoot(): string {
  return process.env.DSH_PROJECTS_ROOT?.trim() || join(homedir(), 'deep-projects')
}

// Per-user scoping (optional): with DSH_PROJECTS_USER_ROOT set, a request carrying the
// `x-dshpw-user` header (set by the dsh-passwords gateway for sub-users, stripped from
// client input) works on <userRoot>/<name>/projects instead of the shared root. Agent tools
// follow the chat: a chat whose working directory lives under <userRoot>/<name>/ uses that
// user's projects; any other chat gets NO projects access (never the shared root). Names
// are validated; nothing user-supplied is ever used as a path.
export const USER_NAME_RE = /^(?!owner$)[A-Za-z0-9_@-][A-Za-z0-9_.@-]{0,63}$/

export function userRoot(): string {
  const v = process.env.DSH_PROJECTS_USER_ROOT?.trim() ?? ''
  return v === '' ? '' : resolve(v) // one normalised form everywhere (rootForCwd, audit, paths)
}

export function userProjectsRoot(name: string): string {
  return join(userRoot(), name, 'projects')
}
