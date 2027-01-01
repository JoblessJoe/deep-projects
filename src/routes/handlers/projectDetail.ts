import { join } from 'node:path'
import { json, parse } from '../../http/index.js'
import { getProject } from '../../projects/index.js'
import { rejectInvalidSlug } from '../requireValidSlug.js'

/** GET /detail?slug= */
export async function handleProjectDetail(request: Request, root: string): Promise<Response> {
  const bad = rejectInvalidSlug(request)
  if (bad) return bad
  const slug = parse(request).get('slug')!
  const project = await getProject(root, slug)
  if (!project) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
  return json({ ok: true, project: { ...project, path: join(root, slug) } })
}
