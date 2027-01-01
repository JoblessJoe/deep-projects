import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { json } from '../../http/index.js'
import { gcRootLazy, listProjects } from '../../projects/index.js'
import { usageInfo } from '../../quota/index.js'
import { sharedWithMe, sharingOn, userOfRoot } from '../../sharing/index.js'

/** GET /list — every project with its path and knowledge file count, plus usage and shared projects. */
export async function handleListProjects(_request: Request, root: string): Promise<Response> {
  const projects = await listProjectsWithPaths(root)
  gcRootLazy(root, (e) => console.error('[deep-projects] gc failed', e))
  const me = sharingOn() ? userOfRoot(root) : null
  return json({
    ok: true,
    projects,
    usage: await usageInfo(root, projects.length),
    ...(sharingOn() ? { sharing: true } : {}),
    ...(me ? { shared: await sharedWithMe(me) } : {}),
  })
}

// path is needed by the client (session cwd filter, new-chat cwd);
// fileCount is a cheap readdir for the card.
async function listProjectsWithPaths(root: string) {
  const records = await listProjects(root)
  return Promise.all(records.map(async (r) => {
    let fileCount = 0
    try { fileCount = (await readdir(join(root, r.slug, 'knowledge'))).length } catch { /* none */ }
    return { ...r, path: join(root, r.slug), fileCount }
  }))
}
