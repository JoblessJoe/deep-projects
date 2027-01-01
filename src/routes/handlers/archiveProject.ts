import { json, parse, readJson } from '../../http/index.js'
import { setArchived } from '../../projects/index.js'
import { rejectInvalidSlug } from '../requireValidSlug.js'

/** POST /archive?slug= — body {archived}. */
export async function handleArchiveProject(request: Request, root: string): Promise<Response> {
  const bad = rejectInvalidSlug(request)
  if (bad) return bad
  const body: { archived?: boolean } = await readJson(request)
  const project = await setArchived(root, parse(request).get('slug')!, !!body.archived)
  if (!project) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
  return json({ ok: true, project })
}
