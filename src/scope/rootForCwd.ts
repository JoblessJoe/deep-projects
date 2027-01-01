import { resolve } from 'node:path'
import { USER_NAME_RE, userProjectsRoot, userRoot } from './userRoots.js'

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
