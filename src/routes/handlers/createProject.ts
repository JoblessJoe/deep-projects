import { join } from 'node:path'
import { fail, json, readJson } from '../../http/index.js'
import { createProject } from '../../projects/index.js'
import { QuotaError, quotaResponse } from '../../quota/index.js'

type CreateBody = { name?: unknown; description?: unknown }

/** POST /create — body {name, description?}. */
export async function handleCreateProject(request: Request, root: string): Promise<Response> {
  const body: CreateBody = await readJson(request)
  const invalid = validateCreateBody(body)
  if (invalid) return invalid
  const name = (body.name as string).trim()
  const description = ((body.description as string | undefined) ?? '').trim()
  try {
    const project = await createProject(root, name, description)
    return json({ ok: true, project: { ...project, path: join(root, project.slug) } })
  } catch (error) {
    return error instanceof QuotaError ? quotaResponse(error) : fail(request, error, 'internalError', 500)
  }
}

function validateCreateBody(body: CreateBody): Response | null {
  if (typeof body.name !== 'string' || (body.description !== undefined && typeof body.description !== 'string')) {
    return json({ ok: false, code: 'badName', error: 'name and description must be strings' }, 400)
  }
  const name = body.name.trim()
  if (!name || name.length > 60) {
    return json({ ok: false, code: 'badName', error: 'name required (1-60 chars)' }, 400)
  }
  if (((body.description as string | undefined) ?? '').trim().length > 500) {
    return json({ ok: false, code: 'badName', error: 'description too long (max 500)' }, 400)
  }
  return null
}
