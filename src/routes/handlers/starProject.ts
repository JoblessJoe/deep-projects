import { fail, json, parse, readJson } from '../../http/index.js'
import { setStarred } from '../../projects/index.js'
import { rejectInvalidSlug } from '../requireValidSlug.js'

/** POST /star?slug= — body {starred}. */
export async function handleStarProject(request: Request, root: string): Promise<Response> {
  const bad = rejectInvalidSlug(request)
  if (bad) return bad
  const body: { starred?: boolean } = await readJson(request)
  try {
    const project = await setStarred(root, parse(request).get('slug')!, !!body.starred)
    if (!project) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
    return json({ ok: true, project })
  } catch (error) {
    return fail(request, error, 'internalError', 500)
  }
}
