// Audit log: one JSON line per successful write (who, what, which project). Never throws,
// never records file contents or memory text (only names and sizes).
import { homedir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import { appendRotating } from '../http/index.js'
import { USER_NAME_RE, userRoot } from '../scope/index.js'

// One file per user (`deep-projects-audit.<name|owner>.log`, 1 MB rotation each), so one user's
// activity can never rotate another's history away. `user` is a validated sub-user name or 'owner';
// the log line labels sub-users `sub:<name>`.
const auditFile = (user: string) => join(homedir(), '.dsh', 'logs', user === 'owner' || !USER_NAME_RE.test(user) ? 'deep-projects-audit.log' : `deep-projects-audit.${user}.log`)

export function audit(user: string, via: 'route' | 'tool', action: string, slug: string | null, detail: Record<string, unknown> = {}): void {
  try {
    const label = user === 'owner' ? 'owner' : `sub:${user}`
    appendRotating(auditFile(user), JSON.stringify({ ts: new Date().toISOString(), user: label, via, action, slug, detail }) + '\n')
  } catch { /* auditing must not break the request */ }
}

/** User for a tool call, from its resolved root (<userRoot>/<name>/projects). */
export function auditTool(root: string, action: string, slug: string, detail: Record<string, unknown> = {}): void {
  const ur = userRoot()
  const name = ur && root.startsWith(ur.replace(/\/+$/, '') + '/') ? basename(dirname(root)) : 'owner'
  audit(name, 'tool', action, slug, detail)
}
