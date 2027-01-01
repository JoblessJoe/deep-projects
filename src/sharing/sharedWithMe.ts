import { readdir } from 'node:fs/promises'
import { isValidSlug, listProjects } from '../projects/index.js'
import { USER_NAME_RE, userProjectsRoot, userRoot } from '../scope/index.js'
import { readMembers } from './members.js'
import { sharingOn } from './sharingConfig.js'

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
