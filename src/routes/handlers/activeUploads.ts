import { json } from '../../http/index.js'
import { activeParts, pruneParts } from '../../uploads/index.js'

/** GET /uploads — piece uploads that received data in the last 90 s (any tab), for the progress chip.
 *  Only uploads into this route's (per-user) root — the dock never shows another user's. */
export async function handleActiveUploads(_request: Request, root: string): Promise<Response> {
  pruneParts()
  return json({ ok: true, uploads: [...activeParts.values()].filter((u) => u.root === root) })
}
