// deep-projects — Claude-Desktop-style Projects for the DeepSeek Harness web GUI.
//
// Host half:
//   * one projects root (default ~/deep-projects, override with DSH_PROJECTS_ROOT)
//   * exact-path JSON routes on the shared /api channel (carrier applies
//     auth + trust before dispatch — no manual checks needed)
//   * nine agent tools, registered per agent on agent/created
//
// Data model: the disk is truth. <root>/<slug>/ holds AGENTS.md (custom
// instructions — auto-loaded natively by the agent in that workspace),
// knowledge/ (user files), README.md (optional). <root>/.projects.json is a
// cache (names, stars, timestamps) reconciled against the directory listing
// on every read.

import { homedir } from 'node:os'
import { join, dirname, basename, resolve } from 'node:path'
import { appendFileSync, mkdirSync, statSync, renameSync, createWriteStream } from 'node:fs'
import { open, readFile, writeFile, rename, rm, stat, truncate } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import {
  searchKnowledge, listProjects, getProject, createProject, deleteProject,
  setStarred, setArchived, setInstructions, renameProject, importKnowledge, deleteKnowledge,
  appendNote, readNotes, setNotes, setGoal, isValidSlug,
  setChatProject, listChatProjects, pruneChatProjects, gcRootLazy,
} from './core.js'

// Re-export the core so the test suite can drive it directly (and so the
// route layer stays the only consumer of dsh ctx).
export * from './core.js'


// --- piece upload (parallel, out of order, resumable) -----------------------
// A big file arrives as fixed-size pieces (?idx=) written at idx*chunk into a
// hidden .parts-<name> file; .parts-<name>.json records which pieces landed
// (and the file's size/piece size/mtime, so a changed file never mixes with an
// old attempt). ?status=1 lists received pieces (resume), ?finish=1 verifies
// all are there, renames into place and unpacks zips.
// ponytail: in-process lock only; fine for one dsh server per projects root.
const partLocks = new Map<string, Promise<unknown>>()
function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (partLocks.get(key) ?? Promise.resolve()).then(fn)
  const tail = run.then(() => undefined, () => undefined)
  partLocks.set(key, tail)
  void tail.then(() => { if (partLocks.get(key) === tail) partLocks.delete(key) })
  return run
}

// Active piece uploads, for the dock: lets any tab (or a reloaded page) see an upload it didn't start.
// `root` scopes the dock: per-user scoping must never show one user's uploads to another.
const activeParts = new Map<string, { slug: string; name: string; got: number; n: number; total: number; chunk: number; at: number; root: string }>()

type PartMap = { total: number; chunk: number; v: string; got: number[] }

async function pieceUpload(request: Request, dest: string, q: URLSearchParams, slug: string, name: string, root: string): Promise<Response> {
  const bad = (error: string) => json({ ok: false, code: 'badBody', error }, 400)
  const total = Number(q.get('total'))
  const chunk = Number(q.get('chunk'))
  const v = q.get('v') ?? ''
  if (!Number.isInteger(total) || total < 1 || !Number.isInteger(chunk) || chunk < 1 || chunk > 256 * 1024 * 1024) {
    return bad('bad total/chunk')
  }
  const n = Math.ceil(total / chunk)
  const part = join(dirname(dest), `.parts-${basename(dest)}`)
  const mapFile = part + '.json'
  // valid map or a fresh one (stale data from a different file is dropped); call inside the lock
  const ensure = async (): Promise<PartMap> => {
    try {
      const m = JSON.parse(await readFile(mapFile, 'utf8')) as PartMap
      if (m.total === total && m.chunk === chunk && m.v === v && Array.isArray(m.got)) return m
    } catch { /* none yet */ }
    await rm(part, { force: true })
    const m: PartMap = { total, chunk, v, got: [] }
    await writeFile(mapFile, JSON.stringify(m))
    return m
  }

  if (q.get('status') !== null) return json({ ok: true, got: (await withLock(part, ensure)).got })

  const idxRaw = q.get('idx')
  if (idxRaw !== null) {
    const idx = Number(idxRaw)
    if (!Number.isInteger(idx) || idx < 0 || idx >= n) return bad('bad idx')
    if (!request.body) return bad('empty body')
    const expected = Math.min(chunk, total - idx * chunk)
    await withLock(part, async () => { await ensure(); await (await open(part, 'a')).close() })
    const ws = createWriteStream(part, { flags: 'r+', start: idx * chunk })
    await pipeline(Readable.fromWeb(request.body as any), ws)
    // 408 = the client retries the piece
    if (ws.bytesWritten !== expected) {
      return json({ ok: false, code: 'shortPiece', error: `piece ${idx}: ${ws.bytesWritten} of ${expected} bytes` }, 408)
    }
    await withLock(part, async () => {
      const m = await ensure()
      if (!m.got.includes(idx)) m.got.push(idx)
      await writeFile(mapFile, JSON.stringify(m))
      activeParts.set(part, { slug, name, got: m.got.length, n, total, chunk, at: Date.now(), root })
    })
  }

  if (q.get('finish') !== null) {
    const early = await withLock(part, async (): Promise<Response | null> => {
      if (!(await stat(mapFile).then(() => true, () => false))) {
        // map gone = already finished (a retry after a lost response)
        const ok = (await stat(dest).then(s => s.size === total, () => false)) ||
          (/\.zip$/i.test(dest) && await stat(dest.slice(0, -4)).then(s => s.isDirectory(), () => false))
        return ok ? json({ ok: true, done: true }) : json({ ok: false, code: 'incomplete', error: 'nothing to finish' }, 409)
      }
      const m = await ensure()
      if (new Set(m.got).size !== n) {
        return json({ ok: false, code: 'incomplete', got: m.got, error: `${m.got.length}/${n} pieces arrived` }, 409)
      }
      activeParts.delete(part)
      await truncate(part, total)
      await rename(part, dest)
      await rm(mapFile, { force: true })
      return null
    })
    if (early) return early
    if (/\.zip$/i.test(dest)) {
      // unpack next to itself into <name>/ and drop the archive
      const { execFile } = await import('node:child_process')
      const { promisify } = await import('node:util')
      await promisify(execFile)('python3', ['-m', 'zipfile', '-e', dest, dest.slice(0, -4)])
      await rm(dest, { force: true })
    }
    return json({ ok: true, done: true })
  }
  return json({ ok: true, done: false })
}

function projectsRoot(): string {
  return process.env.DSH_PROJECTS_ROOT?.trim() || join(homedir(), 'deep-projects')
}

// Per-user scoping (optional): with DSH_PROJECTS_USER_ROOT set, a request carrying the
// `x-dshpw-user` header (set by the dsh-passwords gateway for sub-users, stripped from
// client input) works on <userRoot>/<name>/projects instead of the shared root. Agent tools
// follow the chat: a chat whose working directory lives under <userRoot>/<name>/ uses that
// user's projects; any other chat gets NO projects access (never the shared root). Names
// are validated; nothing user-supplied is ever used as a path.
const USER_NAME_RE = /^[A-Za-z0-9_@-][A-Za-z0-9_.@-]{0,63}$/

function userRoot(): string {
  return process.env.DSH_PROJECTS_USER_ROOT?.trim() ?? ''
}

function userProjectsRoot(name: string): string {
  return join(userRoot(), name, 'projects')
}

/** Malformed sub-user identity header. Callers answer 403 — never the shared root. */
export class InvalidUserError extends Error {
  constructor() { super('invalid user'); this.name = 'InvalidUserError' }
}

/** Projects root for one HTTP request. Throws InvalidUserError on a malformed sub-user header. */
export function rootForRequest(request: Request, base: string): string {
  const name = request.headers.get('x-dshpw-user')?.trim() ?? ''
  if (userRoot() === '' || name === '') return base
  // A sub-user header that is not a valid name must never fall back to the shared root.
  if (!USER_NAME_RE.test(name)) throw new InvalidUserError()
  return userProjectsRoot(name)
}

/** Projects root for an agent, from where its chat lives.
 *  With per-user scoping on, a chat outside <userRoot>/ (or without a cwd) yields null:
 *  its agent tools must refuse, never fall back to the shared root. */
export function rootForCwd(cwd: string | undefined, base: string): string | null {
  const ur = userRoot()
  if (ur === '') return base
  if (!cwd) return null
  cwd = resolve(cwd) // collapse `..` and `//` before the prefix test
  const prefix = resolve(ur) + '/'
  if (!cwd.startsWith(prefix)) return null
  const name = cwd.slice(prefix.length).split('/')[0] ?? ''
  return USER_NAME_RE.test(name) ? userProjectsRoot(name) : null
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

const LOG_FILE = join(homedir(), '.dsh', 'logs', 'deep-projects.log')
const LOG_MAX_BYTES = 1024 * 1024

/** Log an error with route + slug context (console and ~/.dsh/logs/deep-projects.log).
 *  Never throws: logging must not turn one failure into two. */
function logError(request: Request | null, error: unknown): void {
  try {
    let where = ''
    if (request) {
      const u = new URL(request.url)
      where = `${request.method} ${u.pathname}${u.search} `
    }
    const detail = error instanceof Error ? (error.stack ?? error.message) : String(error)
    const line = `${new Date().toISOString()} deep-projects ERROR ${where}${detail}\n`
    console.error(line.trimEnd())
    mkdirSync(dirname(LOG_FILE), { recursive: true })
    try { if (statSync(LOG_FILE).size > LOG_MAX_BYTES) renameSync(LOG_FILE, LOG_FILE + '.1') } catch { /* no log yet */ }
    appendFileSync(LOG_FILE, line)
  } catch { /* ignore */ }
}

/** Log, then answer with a JSON error. The one place route errors turn into responses. */
function fail(request: Request | null, error: unknown, code: string, status: number): Response {
  logError(request, error)
  return json({ ok: false, code, error: describe(error) }, status)
}

/**
 * Route table: exact path + methods. The fetch registry matches exact paths
 * only, so slugs travel as query parameters (slugify keeps them URL-safe).
 */
export function buildRoutes(root: string): Array<{ path: string; methods: string[]; handle: (request: Request) => Promise<Response> }> {
  const parse = (request: Request) => new URL(request.url).searchParams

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
      handle: async () => {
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
        return json({ ok: true, projects })
      },
    },
    {
      path: '/api/deep-projects/create', methods: ['POST'],
      handle: async (request) => {
        let body: { name?: string; description?: string } = {}
        try { body = await request.json() } catch { /* fall through */ }
        const name = (body.name ?? '').trim()
        if (!name || name.length > 60) {
          return json({ ok: false, code: 'badName', error: 'name required (1-60 chars)' }, 400)
        }
        try {
          const project = await createProject(root, name, (body.description ?? '').trim())
          return json({ ok: true, project: { ...project, path: join(root, project.slug) } })
        } catch (error) {
          return fail(request, error, 'internalError', 500)
        }
      },
    },
    {
      path: '/api/deep-projects/detail', methods: ['GET'],
      handle: async (request) => {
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
      handle: async (request) => {
        const bad = guard(request)
        if (bad) return bad
        let body: { name?: string; description?: string; goal?: string } = {}
        try { body = await request.json() } catch { /* fall through */ }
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
      handle: async (request) => {
        const bad = guard(request)
        if (bad) return bad
        let body: { starred?: boolean } = {}
        try { body = await request.json() } catch { /* fall through */ }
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
      handle: async (request) => {
        const bad = guard(request)
        if (bad) return bad
        let body: { archived?: boolean } = {}
        try { body = await request.json() } catch { /* fall through */ }
        const project = await setArchived(root, parse(request).get('slug')!, !!body.archived)
        if (!project) return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
        return json({ ok: true, project })
      },
    },
    {
      path: '/api/deep-projects/instructions', methods: ['POST'],
      handle: async (request) => {
        const bad = guard(request)
        if (bad) return bad
        const declared = Number(request.headers.get('content-length') ?? '')
        if (declared > 512 * 1024) {
          return json({ ok: false, code: 'bodyTooLarge', error: 'instructions too large' }, 413)
        }
        let body: { text?: string } = {}
        try { body = await request.json() } catch { /* fall through */ }
        if (typeof body.text !== 'string') {
          return json({ ok: false, code: 'badText', error: 'text required' }, 400)
        }
        // content-length can be absent or lying; check what we actually parsed.
        if (body.text.length > 512 * 1024) {
          return json({ ok: false, code: 'bodyTooLarge', error: 'instructions too large' }, 413)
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
      path: '/api/deep-projects/delete', methods: ['POST'],
      handle: async (request) => {
        const bad = guard(request)
        if (bad) return bad
        try {
          await deleteProject(root, parse(request).get('slug')!)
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
      handle: async () => {
        const now = Date.now()
        for (const [k, v] of activeParts) if (now - v.at > 90_000) activeParts.delete(k)
        return json({ ok: true, uploads: [...activeParts.values()].filter((u) => u.root === root) })
      },
    },
    {
      // Raw binary body (no multipart): the browser sends the File bytes
      // directly; the filename travels as a query parameter.
      path: '/api/deep-projects/knowledge-upload', methods: ['POST'],
      handle: async (request) => {
        const bad = guard(request)
        if (bad) return bad
        // name may be a relative path (folder upload): every segment must be a plain name
        const name = (parse(request).get('name') ?? '').trim()
        const parts = name.split('/')
        if (!name || name.includes('\\') || parts.some(x => !x || x.startsWith('.'))) {
          return json({ ok: false, code: 'badName', error: 'invalid file name' }, 400)
        }
        if (!(await listProjects(root)).some(r => r.slug === parse(request).get('slug'))) {
          return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
        }
        const { mkdir } = await import('node:fs/promises')
        const destDir = join(root, parse(request).get('slug')!, 'knowledge')
        const dest = join(destDir, ...parts)
        await mkdir(dirname(dest), { recursive: true })
        if (parse(request).get('chunk') !== null) {
          try { return await pieceUpload(request, dest, parse(request), parse(request).get('slug')!, name, root) } catch (error) { return fail(request, error, 'uploadFailed', 500) }
        }
        if (!request.body) return json({ ok: false, code: 'badBody', error: 'empty body' }, 400)
        // Chunked mode (?offset=&total=): the client sends big files in pieces
        // (proxies like Cloudflare cap one request at ~100 MB) into a hidden
        // .part file; a piece at the wrong offset gets 409 + the real size so
        // the client can resume. No offset = whole file in one request.
        const q = parse(request)
        const chunked = q.get('offset') !== null
        const offset = Number(q.get('offset') ?? 0)
        const total = Number(q.get('total') ?? 0)
        const tmp = chunked
          ? join(dirname(dest), `.part-${parts[parts.length - 1]}`)
          : join(dirname(dest), `.upload-${process.pid}-${Date.now()}`)
        try {
          if (chunked) {
            if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(total) || total < 0) {
              return json({ ok: false, code: 'badBody', error: 'bad offset/total' }, 400)
            }
            const have = offset === 0 ? 0 : await stat(tmp).then(st => st.size, () => -1)
            if (have !== offset) return json({ ok: false, code: 'offsetMismatch', size: Math.max(have, 0), error: 'offset mismatch' }, 409)
          }
          await pipeline(Readable.fromWeb(request.body as any), createWriteStream(tmp, { flags: chunked && offset > 0 ? 'a' : 'w' }))
          if (chunked) {
            const size = (await stat(tmp)).size
            if (size < total) return json({ ok: true, name, done: false, size })
          }
          await rename(tmp, dest)
          // zip: unpack next to itself into <name>/ and drop the archive, so agents and search see real files
          if (/\.zip$/i.test(dest)) {
            const { execFile } = await import('node:child_process')
            const { promisify } = await import('node:util')
            await promisify(execFile)('python3', ['-m', 'zipfile', '-e', dest, dest.slice(0, -4)])
            await rm(dest, { force: true })
          }
        } catch (error) {
          // chunked: keep the .part so the client can resume; whole-file: drop it
          if (!chunked) await rm(tmp, { force: true })
          return fail(request, error, 'uploadFailed', 500)
        }
        return json({ ok: true, name, done: true })
      },
    },
    {
      // Project memory (AGENTS.local.md): GET reads, POST replaces the body.
      path: '/api/deep-projects/notes', methods: ['GET', 'POST'],
      handle: async (request) => {
        const bad = guard(request)
        if (bad) return bad
        const slug = parse(request).get('slug')!
        if (request.method === 'POST') {
          let body: { text?: string } = {}
          try { body = await request.json() } catch { /* fall through */ }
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
      handle: async (request) => {
        const bad = guard(request)
        if (bad) return bad
        let body: { text?: string } = {}
        try { body = await request.json() } catch { /* fall through */ }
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
      handle: async () => json({ ok: true, assignments: await listChatProjects(root) }),
    },
    {
      // W10: drop move records for chats that no longer exist. The client
      // posts the live session ids from its sessions list; dsh has no
      // session-delete event to hook, so this pull-based prune is the way.
      path: '/api/deep-projects/assignments-prune', methods: ['POST'],
      handle: async (request) => {
        let body: { live?: unknown } = {}
        try { body = await request.json() } catch { /* fall through */ }
        if (!Array.isArray(body.live) || body.live.some(id => typeof id !== 'string' || !id)) {
          return json({ ok: false, code: 'badBody', error: 'live: array of session ids required' }, 400)
        }
        await pruneChatProjects(root, body.live as string[])
        return json({ ok: true })
      },
    },
    {
      path: '/api/deep-projects/knowledge-delete', methods: ['POST'],
      handle: async (request) => {
        const bad = guard(request)
        if (bad) return bad
        const name = parse(request).get('name') ?? ''
        if (!name || name.includes('/') || name.includes('\\') || name.startsWith('.')) {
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
  ]
}

/** The eight agent-facing tools, bound to a projects root. */
export function buildTools(rootArg: string | (() => string | null)): Array<{
  name: string; description: string; parameters: Record<string, unknown>
  output: { schema: Record<string, unknown>; render: (args: unknown, value: unknown) => Array<{ type: string; text: string }> }
  execute: (args: any) => Promise<unknown>
}> {
  // A null root (per-user scoping on, chat outside the user root) must refuse,
  // never touch the shared root.
  const R = (): string => {
    const r = typeof rootArg === 'function' ? rootArg() : rootArg
    if (r === null) throw new Error('no projects access for this chat (outside the per-user projects scope)')
    return r
  }
  const render = (_args: unknown, value: unknown) => [{ type: 'text', text: JSON.stringify(value) }]
  const recordSchema = {
    type: 'object',
    properties: {
      slug: { type: 'string' },
      name: { type: 'string' },
      description: { type: 'string' },
      starred: { type: 'boolean' },
      archived: { type: 'boolean' },
      createdAt: { type: 'string' },
    },
    required: ['slug', 'name', 'createdAt'],
  }
  return [
    {
      name: 'projects_list',
      description: 'List projects: named workspaces (each with AGENTS.md instructions and a knowledge/ folder) that group related chats. Returns slug, name, description, star state, and archived flag (archived projects are hidden from the UI but still listed here).',
      parameters: { type: 'object', properties: {} },
      output: {
        schema: {
          type: 'object',
          properties: { projects: { type: 'array', items: recordSchema } },
          required: ['projects'],
        },
        render,
      },
      execute: async () => ({ projects: await listProjects(R()) }),
    },
    {
      name: 'projects_create',
      description: 'Create a new dsh-project workspace (folder + AGENTS.md + knowledge/). Use when the user asks to start a project or to group work under a name.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Display name (1-60 chars).' },
          description: { type: 'string', description: 'Optional one-line description.' },
        },
        required: ['name'],
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            ok: { type: 'boolean' },
            project: recordSchema,
            path: { type: 'string' },
          },
          required: ['ok', 'project', 'path'],
        },
        render,
      },
      execute: async (args: { name: string; description?: string }) => {
        const project = await createProject(R(), args.name, args.description ?? '')
        return { ok: true, project, path: join(R(), project.slug) }
      },
    },
    {
      name: 'projects_read',
      description: 'Read a dsh-project: goal, custom instructions (AGENTS.md), project memory, and the list of knowledge files.',
      parameters: {
        type: 'object',
        properties: { slug: { type: 'string', description: 'Project slug from projects_list.' } },
        required: ['slug'],
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            slug: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string' },
            starred: { type: 'boolean' },
            createdAt: { type: 'string' },
            instructions: { type: 'string' },
            goal: { type: 'string' },
            memory: { type: 'string' },
            knowledge: {
              type: 'array',
              items: {
                type: 'object',
                properties: { name: { type: 'string' }, size: { type: 'number' }, mtime: { type: 'number' } },
                required: ['name', 'size', 'mtime'],
              },
            },
          },
          required: ['slug', 'name', 'createdAt', 'instructions', 'knowledge'],
        },
        render,
      },
      execute: async (args: { slug: string }) => {
        const project = await getProject(R(), args.slug)
        if (!project) throw new Error('no such project: ' + args.slug)
        return { ...project, memory: await readNotes(R(), args.slug) }
      },
    },
    {
      name: 'projects_update',
      description: "Change a dsh-project's settings: name, description, goal, custom instructions (replaces AGENTS.md), pinned, and/or archived state. Pass only the fields to change. For memories use projects_add_note / projects_set_memory instead.",
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug from projects_list.' },
          name: { type: 'string', description: 'New display name (1-60 chars).' },
          description: { type: 'string', description: 'New one-line description (empty clears it).' },
          goal: { type: 'string', description: 'What the project is for / what done looks like (empty clears it). Shown to every chat in the project.' },
          instructions: { type: 'string', description: 'Full new AGENTS.md content (replaces it; read it with projects_read first).' },
          pinned: { type: 'boolean', description: 'Pin to (true) or unpin from (false) the sidebar.' },
          archived: { type: 'boolean', description: 'Archive (true: hidden from lists, files kept) or restore (false).' },
        },
        required: ['slug'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' }, changed: { type: 'array', items: { type: 'string' } } },
          required: ['ok', 'changed'],
        },
        render,
      },
      execute: async (args: { slug: string; name?: string; description?: string; goal?: string; instructions?: string; pinned?: boolean; archived?: boolean }) => {
        const changed: string[] = []
        if (args.name !== undefined || args.description !== undefined) {
          await renameProject(R(), args.slug, { name: args.name, description: args.description })
          if (args.name !== undefined) changed.push('name')
          if (args.description !== undefined) changed.push('description')
        }
        if (args.goal !== undefined) {
          await setGoal(R(), args.slug, args.goal)
          changed.push('goal')
        }
        if (args.instructions !== undefined) {
          if (args.instructions.length > 200_000) throw new Error('instructions too large')
          await setInstructions(R(), args.slug, args.instructions)
          changed.push('instructions')
        }
        if (args.pinned !== undefined) {
          if (!(await setStarred(R(), args.slug, args.pinned))) throw new Error('no such project: ' + args.slug)
          changed.push('pinned')
        }
        if (args.archived !== undefined) {
          if (!(await setArchived(R(), args.slug, args.archived))) throw new Error('no such project: ' + args.slug)
          changed.push('archived')
        }
        return { ok: true, changed }
      },
    },
    {
      name: 'projects_search_knowledge',
      description: "Search a project's knowledge documents (md, txt, html, PDF) and return the best matching passages with file names. Use this first for questions about uploaded docs/lecture slides. Large data files (csv, json, xlsx...) are not searched: analyse those with code (python/duckdb) straight from <project>/knowledge/.",
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug.' },
          query: { type: 'string', description: 'Keywords to look for.' },
          limit: { type: 'number', description: 'Max passages (default 5).' },
        },
        required: ['slug', 'query'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' }, hits: { type: 'array' }, skipped: { type: 'array' } },
          required: ['ok', 'hits'],
        },
        render,
      },
      execute: async (args: { slug: string; query: string; limit?: number }) => {
        const r = await searchKnowledge(R(), args.slug, args.query, args.limit ?? 5)
        return { ok: true, ...r }
      },
    },
    {
      name: 'projects_add_knowledge',
      description: 'Copy an existing file (or directory) from disk into a project\'s knowledge/ folder so future chats in that workspace can read it.',
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug.' },
          source: { type: 'string', description: 'Absolute path of the file or directory to copy.' },
        },
        required: ['slug', 'source'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' }, name: { type: 'string' } },
          required: ['ok', 'name'],
        },
        render,
      },
      execute: async (args: { slug: string; source: string }) => {
        // Scoped: the tool runs with server rights, so only the user's own tree may be copied.
        if (userRoot() !== '') {
          const own = dirname(R()) + '/'
          if (!resolve(args.source).startsWith(own)) throw new Error('source must be inside your own folder')
        }
        const name = await importKnowledge(R(), args.slug, args.source)
        return { ok: true, name }
      },
    },
    {
      name: 'projects_add_note',
      description: "Add one memory to a project's memory (AGENTS.local.md, auto-loaded into every chat in that project). Use proactively whenever you learn a lasting fact, decision, or user preference about the project. Don't add duplicates; use projects_set_memory to fix stale ones.",
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug from projects_list.' },
          text: { type: 'string', description: 'The memory (one line, max 2000 chars).' },
        },
        required: ['slug', 'text'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' }, notes: { type: 'string' } },
          required: ['ok', 'notes'],
        },
        render,
      },
      execute: async (args: { slug: string; text: string }) => {
        const notes = await appendNote(R(), args.slug, args.text)
        return { ok: true, notes }
      },
    },
    {
      name: 'projects_set_memory',
      description: "Replace a project's whole memory list (AGENTS.local.md body; the header is kept). Use to correct, merge, or remove wrong or outdated memories. Pass every bullet you want to keep, one '- ' line each. Returns the saved memory.",
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug from projects_list.' },
          text: { type: 'string', description: "Full new memory body: markdown bullets, one per line (max 20000 chars). Empty clears it." },
        },
        required: ['slug', 'text'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' }, notes: { type: 'string' } },
          required: ['ok', 'notes'],
        },
        render,
      },
      execute: async (args: { slug: string; text: string }) => {
        const notes = await setNotes(R(), args.slug, args.text)
        return { ok: true, notes }
      },
    },
    {
      name: 'projects_delete',
      description: 'Delete a dsh-project: removes its folder (instructions, knowledge files) and metadata. Existing sessions are kept.',
      parameters: {
        type: 'object',
        properties: { slug: { type: 'string', description: 'Project slug to delete.' } },
        required: ['slug'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' } },
          required: ['ok'],
        },
        render,
      },
      execute: async (args: { slug: string }) => {
        await deleteProject(R(), args.slug)
        return { ok: true }
      },
    },
  ]
}

/** POST /api/deep-projects/move — exported so tests can drive it with a fake ctx. */
export async function handleMove(ctx: any, request: Request, root: string): Promise<Response> {
  let body: { sessionId?: string; slug?: string | null } = {}
  try { body = await request.json() } catch { /* fall through */ }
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
    target = inProjects ? ctx.workingDirectory.defaultDirectory : original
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

/** Route wrapper: rebuild the route for the request's (per-user) root and map errors to responses. */
export async function dispatch(request: Request, route: { path: string; handle: (r: Request) => Promise<Response> }, root: string): Promise<Response> {
  try {
    // Routes are bound to one root; rebuild them for the request's (per-user) root.
    const scoped = buildRoutes(rootForRequest(request, root)).find((r) => r.path === route.path) ?? route
    return await scoped.handle(request)
  } catch (error) {
    // A malformed sub-user header is a client error (403), not a server error.
    if (error instanceof InvalidUserError) {
      return json({ ok: false, code: 'forbidden', error: 'invalid user' }, 403)
    }
    return fail(request, error, 'internalError', 500)
  }
}

export const inject = ['connection', 'agents', 'workingDirectory']

export function apply(ctx: any): void {
  const root = projectsRoot()
  console.log(`deep-projects: projects root ${root}`)

  // Web routes — the /api channel only exists in web profiles; a tui profile
  // still gets the agent tools.
  if (ctx.connection?.fetch?.register) {
    for (const route of buildRoutes(root)) {
      ctx.effect(
        () => ctx.connection.fetch.register({
          path: route.path,
          methods: route.methods,
          requestBody: 'buffered',
          fetch: (request: Request): Promise<Response> => dispatch(request, route, root),
        }),
        `deep-projects.route${route.path}`,
      )
    }
  }

  // Move a chat into a project (slug) or out of one (no slug): changes the
  // Session's working directory through dsh's working-directory service, as
  // Agent maintenance so it never lands mid-turn. "Out" returns to the chat's
  // original folder, or dsh's default folder when that was a project too.
  if (ctx.connection?.fetch?.register && ctx.workingDirectory) {
    ctx.effect(() => ctx.connection.fetch.register({
      path: '/api/deep-projects/move',
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: (request: Request): Promise<Response> => handleMove(ctx, request, root),
    }), 'deep-projects.route/api/deep-projects/move')
  }

  // Tools are per-agent: register on every agent as it is created.
  if (ctx.on && ctx.agents) {
    ctx.on('agent/created', ({ agent }: { agent: any }) => {
      for (const tool of buildTools(() => rootForCwd(agent.session?.header?.cwd, root))) {
        ctx.effect(
          () => agent.ctx.tools.register(tool),
          `deep-projects.tool.${tool.name}`,
        )
      }
    })
    // Agents that already exist at plugin load (e.g. a restart with a live
    // session): register for those too, if the roots() list is available.
    try {
      for (const agent of ctx.agents.roots?.() ?? []) {
        for (const tool of buildTools(() => rootForCwd(agent.session?.header?.cwd, root))) {
          ctx.effect(
            () => agent.ctx.tools.register(tool),
            `deep-projects.tool.${tool.name}`,
          )
        }
      }
    } catch { /* roots() unavailable — agent/created covers the rest */ }
  }
}
