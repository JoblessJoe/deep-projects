import { fail, json, parse, readJson } from '../../http/index.js'
import { appendNote, readNotes, setNotes } from '../../projects/index.js'
import { rejectInvalidSlug } from '../requireValidSlug.js'

/** Project memory (AGENTS.local.md): GET reads, POST replaces the body. */
export async function handleProjectNotes(request: Request, root: string): Promise<Response> {
  const bad = rejectInvalidSlug(request)
  if (bad) return bad
  const slug = parse(request).get('slug')!
  if (request.method === 'POST') {
    const body: { text?: string } = await readJson(request)
    if (typeof body.text !== 'string') return json({ ok: false, code: 'badText', error: 'text required' }, 400)
    try {
      return json({ ok: true, notes: await setNotes(root, slug, body.text) })
    } catch (error) {
      return fail(request, error, 'badText', 400)
    }
  }
  try {
    return json({ ok: true, notes: await readNotes(root, slug) })
  } catch (error) {
    return fail(request, error, 'notFound', 404)
  }
}

/** POST /note?slug= — body {text} appends one memory bullet. */
export async function handleAppendNote(request: Request, root: string): Promise<Response> {
  const bad = rejectInvalidSlug(request)
  if (bad) return bad
  const body: { text?: string } = await readJson(request)
  if (typeof body.text !== 'string' || !body.text.trim()) {
    return json({ ok: false, code: 'badText', error: 'text required' }, 400)
  }
  try {
    const notes = await appendNote(root, parse(request).get('slug')!, body.text)
    return json({ ok: true, notes })
  } catch (error) {
    return fail(request, error, 'badText', 400)
  }
}
