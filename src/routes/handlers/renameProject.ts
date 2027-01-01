import { fail, json, parse, readJson } from '../../http/index.js'
import { renameProject, setGoal } from '../../projects/index.js'
import { rejectInvalidSlug } from '../requireValidSlug.js'

type RenameBody = { name?: string; description?: unknown; goal?: unknown }

/** POST /rename?slug= — body {name?, description?, goal?}. */
export async function handleRenameProject(request: Request, root: string): Promise<Response> {
  const bad = rejectInvalidSlug(request)
  if (bad) return bad
  const body: RenameBody = await readJson(request)
  const invalid = validateRenameBody(body)
  if (invalid) return invalid
  const name = body.name === undefined ? undefined : body.name.trim()
  try {
    const project = await renameProject(root, parse(request).get('slug')!, {
      name, description: typeof body.description === 'string' ? body.description : undefined,
    })
    if (typeof body.goal === 'string') await setGoal(root, parse(request).get('slug')!, body.goal)
    return json({ ok: true, project })
  } catch (error) {
    return fail(request, error, 'notFound', 404)
  }
}

function validateRenameBody(body: RenameBody): Response | null {
  if (body.name !== undefined && typeof body.name !== 'string') {
    return json({ ok: false, code: 'badName', error: 'name must be a string' }, 400)
  }
  const name = body.name === undefined ? undefined : body.name.trim()
  if (name !== undefined && (!name || name.length > 60)) {
    return json({ ok: false, code: 'badName', error: 'name required (1-60 chars)' }, 400)
  }
  if (typeof body.description === 'string' && body.description.length > 500) {
    return json({ ok: false, code: 'badName', error: 'description too long (max 500)' }, 400)
  }
  if (typeof body.goal === 'string' && body.goal.trim().length > 2000) {
    return json({ ok: false, code: 'goalTooLong', error: 'goal too long (max 2000)' }, 400)
  }
  return null
}
