import { fail, parse } from '../http/index.js'
import { isValidSlug } from '../projects/index.js'

/** A 400 response when the `slug` query parameter is malformed, otherwise null. */
export function rejectInvalidSlug(request: Request): Response | null {
  const slug = parse(request).get('slug') ?? ''
  if (!isValidSlug(slug)) {
    return fail(request, new Error(`invalid slug ${JSON.stringify(slug)}`), 'badSlug', 400)
  }
  return null
}
