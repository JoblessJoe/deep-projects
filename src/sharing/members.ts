// Member list of one shared project: <owner root>/<slug>/members.json, [{user, role:'read'}].
import { readFile, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { USER_NAME_RE } from '../scope/index.js'
import { getProject, withRootLock } from '../projects/index.js'
import { MAX_MEMBERS, userOfRoot } from './sharingConfig.js'

export type Member = { user: string; role: 'read' }
export async function readMembers(ownerRoot: string, slug: string): Promise<Member[]> {
  try {
    const list = JSON.parse(await readFile(join(ownerRoot, slug, 'members.json'), 'utf8'))
    return Array.isArray(list) ? list.filter((m) => m && typeof m.user === 'string' && m.role === 'read') : []
  } catch { return [] }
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
