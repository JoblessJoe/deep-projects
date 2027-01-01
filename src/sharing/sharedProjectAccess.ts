// Shared projects (read-only v1). The owner lists members in <owner root>/<slug>/members.json
// ([{user, role:'read'}]); a member addresses the project as `owner:slug`. Opt-in:
// DSH_PROJECTS_SHARING=1 and per-user scoping on. Read-only is enforced HERE (routes + tools),
// not by the OS: an agent shell with filesystem access can still touch the owner's tree.
import { isValidSlug, listProjects } from '../projects/index.js'
import { USER_NAME_RE, userProjectsRoot } from '../scope/index.js'
import { readMembers } from './members.js'
import { sharingOn } from './sharingConfig.js'
import { NotSharedError } from './sharingErrors.js'

/** `owner:slug` -> parts, both validated (nothing else ever reaches a path). Plain slug -> null. */
export function parseRef(ref: string): { owner: string; slug: string } | null {
  const i = ref.indexOf(':')
  if (i < 0) return null
  const owner = ref.slice(0, i), slug = ref.slice(i + 1)
  return USER_NAME_RE.test(owner) && isValidSlug(slug) ? { owner, slug } : null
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
