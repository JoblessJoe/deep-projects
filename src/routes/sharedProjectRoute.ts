import { json, parse } from '../http/index.js'
import { NotSharedError, resolveShared, userOfRoot } from '../sharing/index.js'
import type { Route } from './routeTypes.js'

/** Shared-project addressing (`slug=owner:slug`): members get GET detail/notes only; any other route or method is 403. */
const SHARED_READ = new Set(['/api/deep-projects/detail', '/api/deep-projects/notes'])

export async function handleSharedProjectRoute(request: Request, route: Route, myRoot: string): Promise<Response> {
  let t
  try { t = await resolveShared(userOfRoot(myRoot), parse(request).get('slug')!) }
  catch (e) { if (e instanceof NotSharedError) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404); throw e }
  if (request.method !== 'GET' || !SHARED_READ.has(route.path)) {
    return json({ ok: false, code: 'readOnly', error: 'read-only: this is a shared project you can only read' }, 403)
  }
  const url = new URL(request.url)
  url.searchParams.set('slug', t.slug)
  const res = await route.handle(new Request(url, { method: 'GET', headers: request.headers }), t.root)
  const out: any = await res.clone().json().catch(() => null)
  if (!out?.project) return res
  // No path (a chat cwd in the owner's tree would map to owner-level tool rights); tag owner/role instead.
  const { path: _p, ...project } = out.project
  return json({ ...out, project: { ...project, ref: `${t.owner}:${t.slug}`, owner: t.owner, role: 'read' } }, res.status)
}
