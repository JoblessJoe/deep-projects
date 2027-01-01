// Shared projects are opt-in: DSH_PROJECTS_SHARING=1 and per-user scoping on.
import { basename, dirname } from 'node:path'
import { USER_NAME_RE, userRoot } from '../scope/index.js'

export const sharingOn = () => userRoot() !== '' && process.env.DSH_PROJECTS_SHARING === '1'
export const MAX_MEMBERS = 50

/** User name behind a per-user root (<userRoot>/<name>/projects), else null. */
export function userOfRoot(root: string): string | null {
  const ur = userRoot()
  if (ur === '' || !root.startsWith(ur.replace(/\/+$/, '') + '/')) return null
  const name = basename(dirname(root))
  return USER_NAME_RE.test(name) ? name : null
}
