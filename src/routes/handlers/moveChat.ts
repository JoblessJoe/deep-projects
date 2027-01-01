import { dirname, join } from 'node:path'
import { fail, json, readJson } from '../../http/index.js'
import { isValidSlug, setChatProject } from '../../projects/index.js'
import { rootForCwd, rootForRequest } from '../../scope/index.js'

type MoveBody = { sessionId?: string; slug?: string | null }

/** POST /move — exported so tests can drive it with a fake ctx. */
export async function handleMove(ctx: any, request: Request, root: string): Promise<Response> {
  const body: MoveBody = await readJson(request)
  const agent = typeof body.sessionId === 'string' ? ctx.agents?.get(body.sessionId) : undefined
  if (!agent) return json({ ok: false, code: 'notLoaded', error: 'chat is not loaded' }, 409)
  let reqRoot: string
  try { reqRoot = rootForRequest(request, root) } catch { return json({ ok: false, code: 'forbidden', error: 'invalid user' }, 403) }
  // A scoped (sub-user) request may only move chats that live in its own projects scope.
  if (reqRoot !== root && rootForCwd(agent.session.header?.cwd, root) !== reqRoot) {
    return json({ ok: false, code: 'forbidden', error: 'not your chat' }, 403)
  }
  if (body.slug && !isValidSlug(body.slug)) return json({ ok: false, code: 'badSlug', error: 'invalid slug' }, 400)
  const target = moveTargetDirectory(ctx, agent, body.slug, reqRoot, root)
  try {
    let cwd = ''
    await agent.runMaintenance(async (signal: AbortSignal) => { cwd = await ctx.workingDirectory.set(agent, target, signal) })
    // Record the explicit move so the client never has to guess a
    // chat's project from its cwd (a moved/renamed folder must not
    // silently claim or lose chats).
    await setChatProject(reqRoot, body.sessionId!, body.slug ?? null).catch(() => { /* bookkeeping only */ })
    return json({ ok: true, cwd })
  } catch (error) {
    return fail(request, error, 'busy', 409)
  }
}

/** Directory the chat should work in: the project folder, or (moving out) its previous/default folder. */
function moveTargetDirectory(ctx: any, agent: any, slug: string | null | undefined, reqRoot: string, root: string): string {
  if (slug) return join(reqRoot, slug)
  const original: string | undefined = agent.session.header?.cwd
  const inProjects = !original || original === reqRoot || original.startsWith(reqRoot + '/')
  // out of the project: a scoped user lands in their own folder, never the global default dir
  return inProjects ? (reqRoot !== root ? dirname(reqRoot) : ctx.workingDirectory.defaultDirectory) : original
}
