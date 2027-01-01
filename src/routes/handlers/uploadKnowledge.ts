import { knowledgeUpload } from '../../uploads/index.js'
import { rejectInvalidSlug } from '../requireValidSlug.js'

/** POST /knowledge-upload — raw binary body (no multipart): the browser sends the File bytes
 *  directly; the filename travels as a query parameter. */
export async function handleUploadKnowledge(request: Request, root: string): Promise<Response> {
  const bad = rejectInvalidSlug(request)
  if (bad) return bad
  return knowledgeUpload(request, root)
}
