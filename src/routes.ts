// Route table (exact path + methods) and the per-request wrapper.
import { QuotaError, quotaResponse, usageInfo } from './quota.js'
import { join, dirname } from 'node:path'
import {
  listProjects, getProject, createProject, deleteProject,
  setStarred, setArchived, setInstructions, renameProject, deleteKnowledge,
  appendNote, readNotes, setNotes, setGoal, isValidSlug,
  setChatProject, listChatProjects, pruneChatProjects, gcRootLazy, INSTRUCTIONS_MAX, instructionsTooLarge, validKnowledgeName,
} from './projects/index.js'
import { json, fail, parse, readJson, BodyTooLargeError } from './http.js'
import { activeParts, knowledgeUpload, pruneParts } from './uploads.js'
import { auditRoute, peekBody } from './audit.js'
import { sharingOn, userOfRoot, resolveShared, sharedWithMe, readMembers, setMember, NotSharedError } from './share.js'
import { InvalidUserError, rootForRequest, rootForCwd, liveCwds, chatsInProject } from './scope.js'

export type Route = { path: string; methods: string[]; handle: (request: Request, root: string) => Promise<Response>; ownRoot?: boolean }
/** What routes need from dsh ctx (only /move uses it) plus the shared base root. */
export type Deps = { agents?: any; workingDirectory?: any; base: string }

/**
 * Route table: exact path + methods. The fetch registry matches exact paths
 * only, so slugs travel as query parameters (slugify keeps them URL-safe).
 */
export function routeTable(deps: Deps): Route[] {
  const guard = (request: Request): Response | null => {
    const slug = parse(request).get('slug') ?? ''
    if (!isValidSlug(slug)) {
      return fail(request, new Error(`invalid slug ${JSON.stringify(slug)}`), 'badSlug', 400)
    }
    return null
  }

  return [
    {
      path: '/api/deep-projects/list', methods: ['GET'],
      handle: async (_request, root) => {
        const { readdir } = await import('node:fs/promises')
        const projects = await listProjects(root).then(async (records) => {
          // path is needed by the client (session cwd filter, new-chat cwd);
          // fileCount is a cheap readdir for the card.
          return Promise.all(records.map(async (r) => {
            let fileCount = 0
            try { fileCount = (await readdir(join(root, r.slug, 'knowledge'))).length } catch { /* none */ }
            return { ...r, path: join(root, r.slug), fileCount }
          }))
        })
        gcRootLazy(root, (e) => console.error('[deep-projects] gc failed', e))
        const me = sharingOn() ? userOfRoot(root) : null
        return json({ ok: true, projects, usage: await usageInfo(root, projects.length), ...(sharingOn() ? { sharing: true } : {}), ...(me ? { shared: await sharedWithMe(me) } : {}) })
      },
    },
    {
      path: '/api/deep-projects/create', methods: ['POST'],
      handle: async (request, root) => {
        let body: { name?: unknown; description?: unknown } = {}
        body = await readJson(request)
        if (typeof body.name !== 'string' || (body.description !== undefined && typeof body.description !== 'string')) {
          return json({ ok: false, code: 'badName', error: 'name and description must be strings' }, 400)
        }
        const name = body.name.trim()
        if (!name || name.length > 60) {
          return json({ ok: false, code: 'badName', error: 'name required (1-60 chars)' }, 400)
        }
        if ((body.description ?? '').trim().length > 500) {
          return json({ ok: false, code: 'badName', error: 'description too long (max 500)' }, 400)
        }
        try {
          const project = await createProject(root, name, (body.description ?? '').trim())
          return json({ ok: true, project: { ...project, path: join(root, project.slug) } })
        } catch (error) {
          return error instanceof QuotaError ? quotaResponse(error) : fail(request, error, 'internalError', 500)
        }
      },
    },
    {
      path: '/api/deep-projects/detail', methods: ['GET'],
      handle: async (request, root) => {
        const bad = guard(request)
        if (bad) return bad
        const slug = parse(request).get('slug')!
        const project = await getProject(root, slug)
        if (!project) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
        return json({ ok: true, project: { ...project, path: join(root, slug) } })
      },
    },
    {
      path: '/api/deep-projects/rename', methods: ['POST'],
      handle: async (request, root) => {
        const bad = guard(request)
        if (bad) return bad
        let body: { name?: string; description?: unknown; goal?: unknown } = {}
        body = await readJson(request)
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
        try {
          const project = await renameProject(root, parse(request).get('slug')!, {
            name, description: typeof body.description === 'string' ? body.description : undefined,
          })
          if (typeof body.goal === 'string') await setGoal(root, parse(request).get('slug')!, body.goal)
          return json({ ok: true, project })
        } catch (error) {
          return fail(request, error, 'notFound', 404)
        }
      },
    },
    {
      path: '/api/deep-projects/star', methods: ['POST'],
      handle: async (request, root) => {
        const bad = guard(request)
        if (bad) return bad
        let body: { starred?: boolean } = {}
        body = await readJson(request)
        try {
          const project = await setStarred(root, parse(request).get('slug')!, !!body.starred)
          if (!project) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
          return json({ ok: true, project })
        } catch (error) {
          return fail(request, error, 'internalError', 500)
        }
      },
    },
    {
      path: '/api/deep-projects/archive', methods: ['POST'],
      handle: async (request, root) => {
        const bad = guard(request)
        if (bad) return bad
        let body: { archived?: boolean } = {}
        body = await readJson(request)
        const project = await setArchived(root, parse(request).get('slug')!, !!body.archived)
        if (!project) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
        return json({ ok: true, project })
      },
    },
    {
      path: '/api/deep-projects/instructions', methods: ['POST'],
      handle: async (request, root) => {
        const bad = guard(request)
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
      },
    },
    {
      // Owner-only member list: GET lists, POST {user, role:'read'|null} adds/removes.
      path: '/api/deep-projects/share', methods: ['GET', 'POST'],
      handle: async (request, root) => {
        const bad = guard(request)
        if (bad) return bad
        if (!sharingOn()) return json({ ok: false, code: 'sharingOff', error: 'sharing is not enabled' }, 403)
        const slug = parse(request).get('slug')!
        if (!(await getProject(root, slug))) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
        if (request.method === 'GET') return json({ ok: true, members: await readMembers(root, slug) })
        let body: { user?: unknown; role?: unknown } = {}
        body = await readJson(request)
        if (typeof body.user !== 'string' || (body.role !== 'read' && body.role !== null)) {
          return json({ ok: false, code: 'badBody', error: "user and role ('read' or null) required" }, 400)
        }
        try { return json({ ok: true, members: await setMember(root, slug, body.user, body.role) }) }
        catch (error) { return fail(request, error, 'badBody', 400) }
      },
    },
    {
      path: '/api/deep-projects/delete', methods: ['POST'],
      handle: async (request, root) => {
        const bad = guard(request)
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
      },
    },
    {
      // Piece uploads that received data in the last 90 s (any tab), for the progress chip.
      // Only uploads into this route's (per-user) root — the dock never shows another user's.
      path: '/api/deep-projects/uploads', methods: ['GET'],
      handle: async (_request, root) => {
        pruneParts()
        return json({ ok: true, uploads: [...activeParts.values()].filter((u) => u.root === root) })
      },
    },
    {
      // Raw binary body (no multipart): the browser sends the File bytes
      // directly; the filename travels as a query parameter.
      path: '/api/deep-projects/knowledge-upload', methods: ['POST'],
      handle: async (request, root) => {
        const bad = guard(request)
        if (bad) return bad
        return knowledgeUpload(request, root)
      },
    },
    {
      // Project memory (AGENTS.local.md): GET reads, POST replaces the body.
      path: '/api/deep-projects/notes', methods: ['GET', 'POST'],
      handle: async (request, root) => {
        const bad = guard(request)
        if (bad) return bad
        const slug = parse(request).get('slug')!
        if (request.method === 'POST') {
          let body: { text?: string } = {}
          body = await readJson(request)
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
      },
    },
    {
      path: '/api/deep-projects/note', methods: ['POST'],
      handle: async (request, root) => {
        const bad = guard(request)
        if (bad) return bad
        let body: { text?: string } = {}
        body = await readJson(request)
        if (typeof body.text !== 'string' || !body.text.trim()) {
          return json({ ok: false, code: 'badText', error: 'text required' }, 400)
        }
        try {
          const notes = await appendNote(root, parse(request).get('slug')!, body.text)
          return json({ ok: true, notes })
        } catch (error) {
          return fail(request, error, 'badText', 400)
        }
      },
    },
    {
      // Explicit chat→project moves (recorded by the move route below). The
      // client matches chats to projects from this record instead of guessing
      // from cwd basenames.
      path: '/api/deep-projects/assignments', methods: ['GET'],
      handle: async (_request, root) => json({ ok: true, assignments: await listChatProjects(root) }),
    },
    {
      // W10: drop move records for chats that no longer exist. The client
      // posts the live session ids from its sessions list; dsh has no
      // session-delete event to hook, so this pull-based prune is the way.
      path: '/api/deep-projects/assignments-prune', methods: ['POST'],
      handle: async (request, root) => {
        let body: { live?: unknown } = {}
        body = await readJson(request, 1024 * 1024)
        if (!Array.isArray(body.live) || body.live.some(id => typeof id !== 'string' || !id)) {
          return json({ ok: false, code: 'badBody', error: 'live: array of session ids required' }, 400)
        }
        await pruneChatProjects(root, body.live as string[])
        return json({ ok: true })
      },
    },
    {
      path: '/api/deep-projects/knowledge-delete', methods: ['POST'],
      handle: async (request, root) => {
        const bad = guard(request)
        if (bad) return bad
        const name = parse(request).get('name') ?? ''
        if (!validKnowledgeName(name)) {
          return json({ ok: false, code: 'badName', error: 'invalid file name' }, 400)
        }
        try {
          await deleteKnowledge(root, parse(request).get('slug')!, name)
          return json({ ok: true })
        } catch (error) {
          return fail(request, error, 'notFound', 404)
        }
      },
    },
    // Chat -> project move: needs dsh ctx, so only when the working-directory service exists.
    // ownRoot: handleMove resolves the (per-user) root itself, after its own chat check.
    ...(deps.workingDirectory ? [{
      path: '/api/deep-projects/move', methods: ['POST'], ownRoot: true,
      handle: (request: Request, root: string) => handleMove(deps, request, root),
    }] : []),
  ]
}

/** POST /api/deep-projects/move — exported so tests can drive it with a fake ctx. */
export async function handleMove(ctx: any, request: Request, root: string): Promise<Response> {
  let body: { sessionId?: string; slug?: string | null } = {}
  body = await readJson(request)
  const agent = typeof body.sessionId === 'string' ? ctx.agents?.get(body.sessionId) : undefined
  if (!agent) return json({ ok: false, code: 'notLoaded', error: 'chat is not loaded' }, 409)
  let reqRoot: string
  try { reqRoot = rootForRequest(request, root) } catch { return json({ ok: false, code: 'forbidden', error: 'invalid user' }, 403) }
  // A scoped (sub-user) request may only move chats that live in its own projects scope.
  if (reqRoot !== root && rootForCwd(agent.session.header?.cwd, root) !== reqRoot) {
    return json({ ok: false, code: 'forbidden', error: 'not your chat' }, 403)
  }
  let target: string
  if (body.slug) {
    if (!isValidSlug(body.slug)) return json({ ok: false, code: 'badSlug', error: 'invalid slug' }, 400)
    target = join(reqRoot, body.slug)
  } else {
    const original: string | undefined = agent.session.header?.cwd
    const inProjects = !original || original === reqRoot || original.startsWith(reqRoot + '/')
    // out of the project: a scoped user lands in their own folder, never the global default dir
    target = inProjects ? (reqRoot !== root ? dirname(reqRoot) : ctx.workingDirectory.defaultDirectory) : original
  }
  try {
    let cwd = ''
    await agent.runMaintenance(async (signal: AbortSignal) => { cwd = await ctx.workingDirectory.set(agent, target, signal) })
    // Record the explicit move so the client never has to guess a
    // chat's project from its cwd (a moved/renamed folder must not
    // silently claim or lose chats).
    await setChatProject(reqRoot, body.sessionId, body.slug ?? null).catch(() => { /* bookkeeping only */ })
    return json({ ok: true, cwd })
  } catch (error) {
    return fail(request, error, 'busy', 409)
  }
}

/** Shared-project addressing (`slug=owner:slug`): members get GET detail/notes only; any other route or method is 403. */
const SHARED_READ = new Set(['/api/deep-projects/detail', '/api/deep-projects/notes'])
async function sharedRoute(request: Request, route: Route, myRoot: string): Promise<Response> {
  let t
  try { t = await resolveShared(userOfRoot(myRoot), parse(request).get('slug')!) }
  catch (e) { if (e instanceof NotSharedError) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404); throw e }
  if (request.method !== 'GET' || !SHARED_READ.has(route.path)) {
    return json({ ok: false, code: 'readOnly', error: 'read-only: this is a shared project you can only read' }, 403)
  }
  const url = new URL(request.url)
  url.searchParams.set('slug', t.slug)
  const res = await route.handle(new Request(url, { method: 'GET', headers: request.headers }), t.root)
  const out: any = await res.clone().json().catch(() => null)
  if (!out?.project) return res
  // No path (a chat cwd in the owner's tree would map to owner-level tool rights); tag owner/role instead.
  const { path: _p, ...project } = out.project
  return json({ ...out, project: { ...project, ref: `${t.owner}:${t.slug}`, owner: t.owner, role: 'read' } }, res.status)
}

/** Route wrapper: resolve the request's (per-user) root once and map errors to responses. */
export async function dispatch(request: Request, route: Route, root: string): Promise<Response> {
  try {
    if (!route.ownRoot && sharingOn() && (new URL(request.url).searchParams.get('slug') ?? '').includes(':')) {
      return await sharedRoute(request, route, rootForRequest(request, root))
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

/** Routes bound to one root (no ctx, so no /move). Kept for the smoke tests. */
export function buildRoutes(root: string): Route[] {
  return routeTable({ base: root }).map((r) => ({ ...r, handle: (request, r2 = root) => r.handle(request, r2) }))
}
