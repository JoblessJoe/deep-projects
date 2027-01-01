// Audit log: one JSON line per successful write (who, what, which project). Never throws,
// never records file contents or memory text (only names and sizes).
import { homedir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import { appendRotating } from './http/index.js'
import { USER_NAME_RE, userRoot } from './scope/index.js'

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

const PEEK = new Set(['rename', 'star', 'archive', 'move', 'share'])
const last = (request: Request) => new URL(request.url).pathname.split('/').pop() ?? ''

/** Clone the (small JSON) body of routes whose audit detail lives in it, before the handler eats it. */
export function peekBody(request: Request): Request | null {
  return request.method === 'POST' && PEEK.has(last(request)) ? request.clone() : null
}

/** Audit a finished route call. Only successful (< 400) writes are logged. */
export async function auditRoute(request: Request, res: Response, peek: Request | null): Promise<void> {
  try {
    if (request.method !== 'POST' || res.status >= 400) return
    const act = last(request)
    const q = new URL(request.url).searchParams
    const hdr = request.headers.get('x-dshpw-user')?.trim() ?? ''
    const user = userRoot() && USER_NAME_RE.test(hdr) ? hdr : 'owner'
    const size = Number(request.headers.get('content-length')) || undefined
    const body: any = peek ? await peek.json().catch(() => ({})) : {}
    const out: any = await res.clone().json().catch(() => ({}))
    const slug = act === 'create' ? out?.project?.slug ?? null : act === 'move' ? body.slug ?? null : q.get('slug')
    const w = (action: string, detail: Record<string, unknown> = {}) => audit(user, 'route', action, slug, detail)
    switch (act) {
      case 'create': return w('create', { name: out?.project?.name })
      case 'delete': return w('delete')
      case 'rename':
        if (body.name !== undefined || body.description !== undefined) w('rename', { name: body.name })
        if (typeof body.goal === 'string') w('goal', { size: body.goal.length })
        return
      case 'instructions': return w('instructions', { size })
      case 'notes': return w('memory-set', { size })
      case 'note': return w('note', { size })
      case 'star': return w('star', { starred: !!body.starred })
      case 'archive': return w('archive', { archived: !!body.archived })
      case 'knowledge-delete': return w('knowledge-delete', { name: q.get('name') })
      case 'knowledge-upload': return out?.done === true ? w('knowledge-upload', { name: out.name ?? q.get('name') }) : undefined
      case 'move': return w('move', { to: body.slug ?? null })
      case 'share': return w('share', { user: body.user, role: body.role })
    }
  } catch { /* never throw into the request */ }
}
