import { fail, json, parse } from '../../http/index.js'
import { deleteKnowledge, validKnowledgeName } from '../../projects/index.js'
import { rejectInvalidSlug } from '../requireValidSlug.js'

/** POST /knowledge-delete?slug=&name= */
export async function handleDeleteKnowledge(request: Request, root: string): Promise<Response> {
  const bad = rejectInvalidSlug(request)
  if (bad) return bad
  const name = parse(request).get('name') ?? ''
  if (!validKnowledgeName(name)) {
    return json({ ok: false, code: 'badName', error: 'invalid file name' }, 400)
  }
  try {
    await deleteKnowledge(root, parse(request).get('slug')!, name)
    return json({ ok: true })
  } catch (error) {
    return fail(request, error, 'notFound', 404)
  }
}
