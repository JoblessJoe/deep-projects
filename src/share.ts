// Shared projects (read-only v1). The owner lists members in <owner root>/<slug>/members.json
// ([{user, role:'read'}]); a member addresses the project as `owner:slug`. Opt-in:
// DSH_PROJECTS_SHARING=1 and per-user scoping on. Read-only is enforced HERE (routes + tools),
// not by the OS: an agent shell with filesystem access can still touch the owner's tree.
import { readFile, readdir, writeFile, rename } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { USER_NAME_RE, userRoot, userProjectsRoot } from './scope/index.js'
import { isValidSlug, getProject, listProjects, withRootLock } from './projects/index.js'

export const sharingOn = () => userRoot() !== '' && process.env.DSH_PROJECTS_SHARING === '1'
export const MAX_MEMBERS = 50
export class ReadOnlyError extends Error {
  constructor() { super('read-only: this is a shared project you can only read'); this.name = 'ReadOnlyError' }
}
export class NotSharedError extends Error {
  constructor() { super('no such project'); this.name = 'NotSharedError' }
}

/** User name behind a per-user root (<userRoot>/<name>/projects), else null. */
export function userOfRoot(root: string): string | null {
  const ur = userRoot()
  if (ur === '' || !root.startsWith(ur.replace(/\/+$/, '') + '/')) return null
  const name = basename(dirname(root))
  return USER_NAME_RE.test(name) ? name : null
}

/** `owner:slug` -> parts, both validated (nothing else ever reaches a path). Plain slug -> null. */
export function parseRef(ref: string): { owner: string; slug: string } | null {
  const i = ref.indexOf(':')
  if (i < 0) return null
  const owner = ref.slice(0, i), slug = ref.slice(i + 1)
  return USER_NAME_RE.test(owner) && isValidSlug(slug) ? { owner, slug } : null
}

type Member = { user: string; role: 'read' }
export async function readMembers(ownerRoot: string, slug: string): Promise<Member[]> {
  try {
    const list = JSON.parse(await readFile(join(ownerRoot, slug, 'members.json'), 'utf8'))
    return Array.isArray(list) ? list.filter((m) => m && typeof m.user === 'string' && m.role === 'read') : []
  } catch { return [] }
}

/** The one role check: 'read' if `user` is listed in owner's project, else null. Read fresh every call, so revoking is immediate. */
export async function roleFor(user: string, owner: string, slug: string): Promise<'read' | null> {
  if (!sharingOn() || user === owner) return null
  return (await readMembers(userProjectsRoot(owner), slug)).some((m) => m.user === user) ? 'read' : null
}

/** Resolve a shared ref for `user` to the owner's root + slug, or throw NotSharedError (404, never leaks existence). */
export async function resolveShared(user: string | null, ref: string): Promise<{ root: string; slug: string; owner: string }> {
  const p = parseRef(ref)
  if (!user || !p || !(await roleFor(user, p.owner, p.slug))) throw new NotSharedError()
  const root = userProjectsRoot(p.owner)
  if ((await listProjects(root)).find((r) => r.slug === p.slug)?.archived) throw new NotSharedError() // archiving hides it from members too
  return { root, ...p }
}

/** Projects other users shared with `user`. ponytail: scans every user's projects dir; add an index if user count grows. */
export async function sharedWithMe(user: string) {
  const out: Array<Record<string, unknown>> = []
  if (!sharingOn()) return out
  for (const owner of await readdir(userRoot()).catch(() => [] as string[])) {
    if (owner === user || !USER_NAME_RE.test(owner)) continue
    const root = userProjectsRoot(owner)
    const slugs: string[] = []
    for (const s of await readdir(root).catch(() => [] as string[])) {
      if (isValidSlug(s) && (await readMembers(root, s)).some((m) => m.user === user)) slugs.push(s)
    }
    if (!slugs.length) continue
    for (const r of await listProjects(root)) {
      if (slugs.includes(r.slug) && !r.archived) out.push({ ref: `${owner}:${r.slug}`, owner, role: 'read', slug: r.slug, name: r.name, description: r.description })
    }
  }
  return out
}

/** Owner-only: add (role 'read') or remove (role null) a member. */
export async function setMember(ownerRoot: string, slug: string, user: string, role: 'read' | null): Promise<Member[]> {
  if (!USER_NAME_RE.test(user)) throw new Error('invalid user name')
  if (user === userOfRoot(ownerRoot)) throw new Error('cannot share with yourself')
  if (!(await getProject(ownerRoot, slug))) throw new Error('no such project')
  return withRootLock(ownerRoot, async () => {
    const next = (await readMembers(ownerRoot, slug)).filter((m) => m.user !== user)
    if (role) next.push({ user, role })
    if (next.length > MAX_MEMBERS) throw new Error(`too many members (max ${MAX_MEMBERS})`)
    const file = join(ownerRoot, slug, 'members.json')
    await writeFile(file + '.tmp', JSON.stringify(next, null, 2))
    await rename(file + '.tmp', file)
    return next
  })
}
