// Per-user scoping: which projects root a request or an agent works on.
import { homedir } from 'node:os'
import { createHmac, timingSafeEqual } from 'node:crypto'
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

/** Malformed sub-user identity header. Callers answer 403 — never the shared root. */
export class InvalidUserError extends Error {
  constructor() { super('invalid user'); this.name = 'InvalidUserError' }
}

/** Projects root for one HTTP request. Throws InvalidUserError on a malformed sub-user header. */
export function rootForRequest(request: Request, base: string): string {
  const raw = request.headers.get('x-dshpw-user')
  const name = raw?.trim() ?? ''
  if (userRoot() === '' || raw === null) return base
  if (name === '') throw new InvalidUserError() // present but blank: never the owner root
  // A sub-user header that is not a valid name must never fall back to the shared root.
  if (!USER_NAME_RE.test(name)) throw new InvalidUserError()
  // Optional HMAC check (DSH_PROJECTS_HEADER_SECRET): sig = hex HMAC-SHA256(secret, name+"\n"+unixMinute), +-1 minute.
  const secret = process.env.DSH_PROJECTS_HEADER_SECRET ?? ''
  if (secret !== '') {
    const got = Buffer.from(request.headers.get('x-dshpw-sig')?.trim() ?? '')
    const minute = Math.floor(Date.now() / 60000)
    const good = [minute, minute - 1, minute + 1].some((m) => {
      const want = Buffer.from(createHmac('sha256', secret).update(`${name}\n${m}`).digest('hex'))
      return want.length === got.length && timingSafeEqual(want, got)
    })
    if (!good) throw new InvalidUserError()
  }
  return userProjectsRoot(name)
}

/** Projects root for an agent, from where its chat lives.
 *  With per-user scoping on, a chat outside <userRoot>/ (or without a cwd) yields null:
 *  its agent tools must refuse, never fall back to the shared root. */
export function rootForCwd(cwd: string | undefined, base: string): string | null {
  const ur = userRoot()
  if (ur === '') return base
  if (!cwd) return null
  cwd = resolve(cwd) // collapse `..` and `//` before the prefix test
  const prefix = resolve(ur) + '/'
  // The shared base root belongs to the owner: his chats there keep their projects tools.
  // (Sub-users are confined by the gateway's allowed_folders and never get chats in it.)
  if (!cwd.startsWith(prefix)) return cwd === resolve(base) || cwd.startsWith(resolve(base) + '/') ? base : null
  const name = cwd.slice(prefix.length).split('/')[0] ?? ''
  return USER_NAME_RE.test(name) ? userProjectsRoot(name) : null
}

/** Working directories of all live chats (from dsh ctx.agents). */
export function liveCwds(agents: any): string[] {
  try {
    return [...(agents?.roots?.() ?? [])].map((a: any) => a?.session?.header?.cwd).filter((c: unknown): c is string => typeof c === 'string')
  } catch { return [] }
}

/** How many of these cwds are inside <root>/<slug>. */
export function chatsInProject(cwds: string[], root: string, slug: string): number {
  const dir = resolve(root, slug)
  return cwds.filter((c) => { const r = resolve(c); return r === dir || r.startsWith(dir + '/') }).length
}
