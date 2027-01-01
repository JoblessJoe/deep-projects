import { fail, json, parse, readJson } from '../../http/index.js'
import { getProject } from '../../projects/index.js'
import { readMembers, setMember, sharingOn } from '../../sharing/index.js'
import { rejectInvalidSlug } from '../requireValidSlug.js'

/** Owner-only member list: GET lists, POST {user, role:'read'|null} adds/removes. */
export async function handleProjectMembers(request: Request, root: string): Promise<Response> {
  const bad = rejectInvalidSlug(request)
  if (bad) return bad
  if (!sharingOn()) return json({ ok: false, code: 'sharingOff', error: 'sharing is not enabled' }, 403)
  const slug = parse(request).get('slug')!
  if (!(await getProject(root, slug))) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
  if (request.method === 'GET') return json({ ok: true, members: await readMembers(root, slug) })
  const body: { user?: unknown; role?: unknown } = await readJson(request)
  if (typeof body.user !== 'string' || (body.role !== 'read' && body.role !== null)) {
    return json({ ok: false, code: 'badBody', error: "user and role ('read' or null) required" }, 400)
  }
  try { return json({ ok: true, members: await setMember(root, slug, body.user, body.role) }) }
  catch (error) { return fail(request, error, 'badBody', 400) }
}
