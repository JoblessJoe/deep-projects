import { BodyTooLargeError, fail, json } from '../http/index.js'
import { auditRoute, peekBody } from '../audit/index.js'
import { InvalidUserError, rootForRequest } from '../scope/index.js'
import { sharingOn } from '../sharing/index.js'
import { handleSharedProjectRoute } from './sharedProjectRoute.js'
import type { Route } from './routeTypes.js'

/** Route wrapper: resolve the request's (per-user) root once and map errors to responses. */
export async function dispatch(request: Request, route: Route, root: string): Promise<Response> {
  try {
    if (!route.ownRoot && sharingOn() && (new URL(request.url).searchParams.get('slug') ?? '').includes(':')) {
      return await handleSharedProjectRoute(request, route, rootForRequest(request, root))
    }
    const peek = peekBody(request) // audit needs small JSON bodies after the handler consumed them
    const res = await route.handle(request, route.ownRoot ? root : rootForRequest(request, root))
    await auditRoute(request, res, peek)
    return res
  } catch (error) {
    if (error instanceof BodyTooLargeError) return json({ ok: false, code: 'bodyTooLarge', error: 'request body too large' }, 413)
    // A malformed sub-user header is a client error (403), not a server error.
    if (error instanceof InvalidUserError) {
      return json({ ok: false, code: 'forbidden', error: 'invalid user' }, 403)
    }
    return fail(request, error, 'internalError', 500)
  }
}
