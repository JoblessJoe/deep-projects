import { BodyTooLargeError, fail, json, parse, readJson } from '../../http/index.js'
import { INSTRUCTIONS_MAX, instructionsTooLarge, setInstructions } from '../../projects/index.js'
import { rejectInvalidSlug } from '../requireValidSlug.js'

/** POST /instructions?slug= — body {text} replaces AGENTS.md. */
export async function handleSetInstructions(request: Request, root: string): Promise<Response> {
  const bad = rejectInvalidSlug(request)
  if (bad) return bad
  let body: { text?: string } = {}
  try { body = await readJson(request, INSTRUCTIONS_MAX * 4) } catch (e) {
    if (e instanceof BodyTooLargeError) return json({ ok: false, code: 'bodyTooLarge', error: instructionsTooLarge() }, 413)
    throw e
  }
  if (typeof body.text !== 'string') {
    return json({ ok: false, code: 'badText', error: 'text required' }, 400)
  }
  // content-length can be absent or lying; check what we actually parsed.
  if (body.text.length > INSTRUCTIONS_MAX) {
    return json({ ok: false, code: 'bodyTooLarge', error: instructionsTooLarge() }, 413)
  }
  try {
    await setInstructions(root, parse(request).get('slug')!, body.text)
    return json({ ok: true })
  } catch (error) {
    return fail(request, error, 'notFound', 404)
  }
}
