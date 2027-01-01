import { fail, json, parse } from '../../http/index.js'
import { deleteProject } from '../../projects/index.js'
import { chatsInProject, liveCwds } from '../../scope/index.js'
import { rejectInvalidSlug } from '../requireValidSlug.js'
import type { Deps, Route } from '../routeTypes.js'

/** POST /delete?slug= — refuses (409) while chats work inside the project, unless force=1. */
export function handleDeleteProject(deps: Deps): Route['handle'] {
  return async (request, root) => {
    const bad = rejectInvalidSlug(request)
    if (bad) return bad
    try {
      const q = parse(request)
      const n = chatsInProject(liveCwds(deps.agents), root, q.get('slug')!)
      if (n > 0 && q.get('force') !== '1') {
        return json({ ok: false, code: 'inUse', error: `${n} chat(s) are working inside this project`, chats: n }, 409)
      }
      await deleteProject(root, q.get('slug')!)
      return json({ ok: true })
    } catch (error) {
      return fail(request, error, 'notFound', 404)
    }
  }
}
