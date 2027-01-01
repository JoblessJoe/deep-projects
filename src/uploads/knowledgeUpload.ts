// Knowledge-file uploads: whole file, ?offset= chunks, or ?chunk= pieces.
import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fail, json, parse } from '../http/index.js'
import { assertInsideKnowledge, listProjects, validKnowledgeName } from '../projects/index.js'
import { QuotaError, invalidateUsage, quotaResponse } from '../quota/index.js'
import { pieceUpload } from './pieceUpload.js'
import { streamedFileUpload } from './streamedFileUpload.js'

/** Knowledge-upload handler (after slug guard). */
export async function knowledgeUpload(request: Request, root: string): Promise<Response> {
  // name may be a relative path (folder upload): every segment must be a plain name
  const name = (parse(request).get('name') ?? '').trim()
  const parts = name.split('/')
  if (!validKnowledgeName(name)) {
    return json({ ok: false, code: 'badName', error: 'invalid file name' }, 400)
  }
  const slug = parse(request).get('slug')!
  if (!(await listProjects(root)).some(r => r.slug === slug)) {
    return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
  }
  const dest = join(root, slug, 'knowledge', ...parts)
  await mkdir(dirname(dest), { recursive: true })
  try { await assertInsideKnowledge(root, slug, dirname(dest)) } catch { return json({ ok: false, code: 'badName', error: 'invalid file name' }, 400) }
  if (parse(request).get('chunk') !== null) {
    try {
      return await pieceUpload(request, dest, parse(request), slug, name, root)
    } catch (error) {
      return error instanceof QuotaError ? quotaResponse(error) : fail(request, error, 'uploadFailed', 500)
    } finally { invalidateUsage(root) }
  }
  return streamedFileUpload(request, root, name, parts, dest)
}
