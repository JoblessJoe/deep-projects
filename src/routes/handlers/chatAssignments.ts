import { json, readJson } from '../../http/index.js'
import { listChatProjects, pruneChatProjects } from '../../projects/index.js'

/** GET /assignments — explicit chat→project moves (recorded by the move route). The
 *  client matches chats to projects from this record instead of guessing from cwd basenames. */
export async function handleListAssignments(_request: Request, root: string): Promise<Response> {
  return json({ ok: true, assignments: await listChatProjects(root) })
}

/** POST /assignments-prune — drop move records for chats that no longer exist. The client
 *  posts the live session ids from its sessions list; dsh has no session-delete event to
 *  hook, so this pull-based prune is the way. */
export async function handlePruneAssignments(request: Request, root: string): Promise<Response> {
  const body: { live?: unknown } = await readJson(request, 1024 * 1024)
  if (!Array.isArray(body.live) || body.live.some(id => typeof id !== 'string' || !id)) {
    return json({ ok: false, code: 'badBody', error: 'live: array of session ids required' }, 400)
  }
  await pruneChatProjects(root, body.live as string[])
  return json({ ok: true })
}
