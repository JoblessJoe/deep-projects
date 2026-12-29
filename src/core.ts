// Pure filesystem + state core for deep-projects. No dsh/ctx imports —
// testable standalone and swappable behind the route layer.
//
// Layout (disk is truth; state.json is a cache, reconciled on every read):
//   <root>/<slug>/
//     AGENTS.md        — project instructions (auto-loaded by the agent natively)
//     README.md        — optional description
//     AGENTS.local.md  — project memory (bullets; auto-loaded, kept current by agents)
//     knowledge/       — user knowledge files
//   <root>/.projects.json  — cache: [{slug, name, description, starred, createdAt}]

import {
  mkdir, rm, realpath, readdir, readFile, writeFile as rawWriteFile, stat, lstat, cp, rename,
} from 'node:fs/promises'
import { join, basename, dirname } from 'node:path'
import { Worker } from 'node:worker_threads'
import { createHash } from 'node:crypto'
import { checkQuota, checkFileSize, checkProjectCount, invalidateUsage, rootUsage, limits } from './quota.js'

export type ProjectRecord = {
  slug: string
  name: string
  description?: string
  starred?: boolean
  archived?: boolean
  createdAt: string
}

/** Which project a chat belongs to, as recorded by an explicit move. */
export type ChatAssignment = { sessionId: string; slug: string | null; at: string }

export type ProjectsState = {
  /** Version marker: an array at the top level is the legacy record-list shape. */
  version?: number
  records: ProjectRecord[]
  assignments: ChatAssignment[]
}

export type KnowledgeFile = { name: string; size: number; mtime: number; dir?: boolean }

export type ProjectDetail = ProjectRecord & {
  instructions: string
  knowledge: KnowledgeFile[]
  goal: string
}

/** Atomic write: a crash mid-write leaves the old file, never a truncated one. */
async function writeFile(path: string, data: string): Promise<void> {
  const tmp = `${path}.${process.pid}.tmp`
  await rawWriteFile(tmp, data)
  await rename(tmp, path)
}

/** Max size of AGENTS.md written via route or tool (it loads into every chat). Existing larger files still load. */
export const INSTRUCTIONS_MAX = 32 * 1024
export const instructionsTooLarge = (): string =>
  `instructions too large (max ${INSTRUCTIONS_MAX / 1024} KB): move bulk text into knowledge/ files`

const HISTORY_DIR = '.history'
const HISTORY_KEEP = 10

/** Copy <project>/<name> to <project>/.history/<name>.<timestamp> (newest 10 kept) before an overwrite.
 *  Call inside withRootLock. No-op when the file does not exist yet. */
export async function snapshotFile(root: string, slug: string, name: string): Promise<void> {
  assertSlug(slug)
  const src = join(root, slug, name)
  try { await stat(src) } catch { return }
  const dir = join(root, slug, HISTORY_DIR)
  await mkdir(dir, { recursive: true })
  const base = `${name}.${new Date().toISOString().replace(/[:.]/g, '-')}`
  let dest = join(dir, base)
  for (let i = 1; await stat(dest).then(() => true, () => false); i++) dest = join(dir, `${base}-${i}`) // same-ms overwrite
  await cp(src, dest)
  const old = (await readdir(dir)).filter(f => f.startsWith(name + '.')).sort()
  for (const f of old.slice(0, Math.max(0, old.length - HISTORY_KEEP))) await rm(join(dir, f), { force: true })
}

const STATE_NAME = '.projects.json'
const AGENTS_NAME = 'AGENTS.md'
const KNOWLEDGE_DIR = 'knowledge'

/** A slug is one path segment: alphanumerics, dashes, underscores, 1-60 chars.
 *  Every exported function that joins a slug into a filesystem path validates
 *  it first: the agent tools take slugs from model output, so a malformed
 *  slug (e.g. "../../etc") must never reach join()/rm()/writeFile(). */
const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/
export function isValidSlug(slug: unknown): slug is string {
  return typeof slug === 'string' && SLUG_RE.test(slug)
}
function assertSlug(slug: string): void {
  if (!isValidSlug(slug)) throw new Error('invalid slug: ' + JSON.stringify(String(slug).slice(0, 80)))
}

const DEFAULT_AGENTS = `# Project instructions

Describe the project, its conventions, and anything the agent should always
know when working here.

Read files in knowledge/ when relevant.
`

// Project memory lives in AGENTS.local.md: the host auto-loads it (as the local
// instruction overlay) into every chat whose cwd is the project, so agents
// always see it. The header tells them to keep it current. notes.md is the
// pre-0.4 location and is migrated on first touch.
const MEMORY_NAME = 'AGENTS.local.md'
const LEGACY_NOTES = 'notes.md'
const MEMORY_MAX = 20_000
export const MEMORY_HEADER = `# Project memory

<!-- deep-projects: loaded into every chat in this project. Agents: the project goal
says what this project is for; keep your work aligned with it and update it with
projects_update when the user changes direction. Keep the memory list current: add
lasting facts, decisions and user preferences with projects_add_note; fix or remove
wrong or stale lines with projects_set_memory. One bullet per memory. -->
`
const GOAL_OPEN = '## Project goal\n<!-- dsh-projects:goal -->\n'
const GOAL_CLOSE = '\n<!-- /dsh-projects:goal -->\n'
export const GOAL_MAX = 2000
export const NAME_MAX = 60
export const DESCRIPTION_MAX = 500
/** User text must not carry the goal-block markers (they'd corrupt parseMemory). */
const stripMarkers = (t: string) => t.replaceAll('<!-- dsh-projects:goal -->', '').replaceAll('<!-- /dsh-projects:goal -->', '')

async function memoryFile(root: string, slug: string): Promise<string> {
  assertSlug(slug)
  const rec = (await listProjects(root)).find(r => r.slug === slug)
  if (!rec) throw new Error('no such project')
  const dir = join(root, slug)
  const path = join(dir, MEMORY_NAME)
  try { await stat(path) } catch {
    let legacy = ''
    try { legacy = await readFile(join(dir, LEGACY_NOTES), 'utf8') } catch { /* nothing to migrate */ }
    if (legacy.trim()) {
      await writeFile(path, MEMORY_HEADER + '\n' + legacy.trimEnd() + '\n')
      await rm(join(dir, LEGACY_NOTES), { force: true })
    }
  }
  return path
}

/** Split a memory file into its goal block and memory body (header dropped, any header version). */
function parseMemory(text: string): { goal: string; body: string } {
  let rest = text.replace(/^# Project memory\n\n<!--[\s\S]*?-->\n/, '').replace(/^\n+/, '')
  let goal = ''
  if (rest.startsWith(GOAL_OPEN)) {
    const end = rest.indexOf(GOAL_CLOSE)
    if (end >= 0) {
      goal = rest.slice(GOAL_OPEN.length, end).trim()
      rest = rest.slice(end + GOAL_CLOSE.length).replace(/^\n+/, '')
    }
  }
  return { goal, body: rest }
}

async function readMemory(root: string, slug: string): Promise<{ path: string; goal: string; body: string }> {
  const path = await memoryFile(root, slug)
  let text = ''
  try { text = await readFile(path, 'utf8') } catch { /* none yet */ }
  return { path, ...parseMemory(text) }
}

/** Write the memory file; with `snap` a .history copy is taken first, but only when the content changes
 *  (an unchanged write must not push real versions out of the 10 kept). */
async function writeMemory(path: string, goal: string, body: string, snap?: { root: string; slug: string }): Promise<void> {
  const next = MEMORY_HEADER
    + (goal ? '\n' + GOAL_OPEN + goal + GOAL_CLOSE : '')
    + (body ? '\n' + body + '\n' : '')
  if (snap) {
    if (await readFile(path, 'utf8').catch(() => null) === next) return
    await snapshotFile(snap.root, snap.slug, MEMORY_NAME)
  }
  await writeFile(path, next)
}

/** Read the project memory (header and goal stripped; '' when absent). */
export async function readNotes(root: string, slug: string): Promise<string> {
  return (await readMemory(root, slug)).body
}

/** Unlocked body replacement; callers that read-then-write must hold withRootLock. */
async function setNotesUnlocked(root: string, slug: string, text: string, snap = false): Promise<string> {
  const { path, goal } = await readMemory(root, slug)
  const body = stripMarkers(parseMemory(text).body).trim()
  if (body.length > MEMORY_MAX) throw new Error(`memory too long (max ${MEMORY_MAX} chars)`)
  await writeMemory(path, goal, body, snap ? { root, slug } : undefined)
  return body ? body + '\n' : ''
}

/** Replace the whole memory body (header and goal are kept). Returns the body. */
export async function setNotes(root: string, slug: string, text: string): Promise<string> {
  return withRootLock(root, async () => {
    return setNotesUnlocked(root, slug, text, true)
  })
}

/** Read the project goal ('' when unset). */
export async function readGoal(root: string, slug: string): Promise<string> {
  return (await readMemory(root, slug)).goal
}

/** Set the project goal (empty clears it). Lives in the auto-loaded memory file so every chat sees it. */
export async function setGoal(root: string, slug: string, text: string): Promise<string> {
  return withRootLock(root, async () => {
    const { path, body } = await readMemory(root, slug)
    const goal = stripMarkers(text).trim()
    if (goal.length > GOAL_MAX) throw new Error(`goal too long (max ${GOAL_MAX} chars)`)
    await writeMemory(path, goal, body.trim(), { root, slug })
    return goal
  })
}

/** Append one dated memory bullet (tagged "agent" when written by a tool). Returns the full memory body. */
export async function appendNote(root: string, slug: string, text: string, source: 'agent' | 'user' = 'user'): Promise<string> {
  return withRootLock(root, async () => {
    const body = stripMarkers(text).trim().replace(/\s+/g, ' ')
    if (!body) throw new Error('empty note')
    if (body.length > 2000) throw new Error('note too long (max 2000 chars)')
    const existing = (await readMemory(root, slug)).body.trimEnd()
    const stamp = new Date().toISOString().slice(0, 10)
    return setNotesUnlocked(root, slug, (existing ? existing + '\n' : '') + `- ${body} _(${source === 'agent' ? 'agent, ' : ''}${stamp})_`)
  })
}

/** URL-safe slug: accents folded (Café -> Cafe), everything else non-alphanumeric becomes '-'.
 *  A name with nothing left (CJK-only, punctuation-only) gets a stable `p-<8 hex of sha1(name)>`. */
export function slugify(name: string): string {
  if (!name.trim()) throw new Error('invalid name')
  const s = name
    .trim()
    .normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return s || 'p-' + createHash('sha1').update(name.trim()).digest('hex').slice(0, 8)
}

function statePath(root: string) { return join(root, STATE_NAME) }

/** Serializes every mutating core operation on one root, so concurrent
 *  agent/tool calls can't lose writes or race slug choice (read-modify-write
 *  on .projects.json and AGENTS.local.md is otherwise unprotected). */
const rootLocks = new Map<string, Promise<unknown>>()
export async function withRootLock<T>(root: string, action: () => Promise<T>): Promise<T> {
  const prev = rootLocks.get(root) ?? Promise.resolve()
  const run = prev.then(action, action)
  const tail = run.then(() => undefined, () => undefined)
  rootLocks.set(root, tail)
  void tail.then(() => { if (rootLocks.get(root) === tail) rootLocks.delete(root) })
  return run
}

export async function loadState(root: string): Promise<ProjectsState> {
  try {
    const raw = await readFile(statePath(root), 'utf8')
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return { records: parsed as ProjectRecord[], assignments: [] }
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.records)) {
      return {
        version: 1,
        records: parsed.records as ProjectRecord[],
        assignments: Array.isArray(parsed.assignments) ? parsed.assignments as ChatAssignment[] : [],
      }
    }
  } catch { /* first run or corrupt → rebuild from disk */ }
  return reconcile(root, { records: [], assignments: [] })
}

async function saveState(root: string, state: ProjectsState): Promise<void> {
  await mkdir(root, { recursive: true })
  await writeFile(statePath(root), JSON.stringify({ version: 1, ...state }, null, 2))
}

/** Disk is truth: rebuild the cache from directories that look like projects. */
async function reconcile(root: string, state: ProjectsState): Promise<ProjectsState> {
  const records = state.records
  let entries: string[] = []
  try {
    entries = (await readdir(root)).filter(n =>
      !n.startsWith('.') && !n.endsWith(STATE_NAME))
  } catch {
    return state
  }
  const bySlug = new Map(records.map(r => [r.slug, r]))
  const out: ProjectRecord[] = []
  for (const name of entries.sort()) {
    let st
    try {
      st = await stat(join(root, name))
      if (!st.isDirectory()) continue
    } catch { continue }
    if (!isValidSlug(name)) continue // would be listed but every action on it fails
    const existing = bySlug.get(name)
    if (existing) { out.push(existing); continue }
    // stable across reads: from the folder itself, not "now"
    const born = st.birthtimeMs > 0 ? st.birthtime : st.mtime
    out.push({
      slug: name,
      name,
      createdAt: born.toISOString(),
    })
  }
  return { ...state, records: out }
}

export async function listProjects(root: string): Promise<ProjectRecord[]> {
  return (await loadFullState(root)).records
}

/** Loaded + reconciled view. Never writes: reads can't clobber a concurrent
 *  mutation. Mutators (inside withRootLock) persist via saveState. */
async function loadFullState(root: string): Promise<ProjectsState> {
  return reconcile(root, await loadState(root))
}

/** Record that a chat was explicitly moved into (slug) or out of (null) a project. */
export async function setChatProject(root: string, sessionId: string, slug: string | null): Promise<void> {
  await withRootLock(root, async () => {
    const state = await loadFullState(root)
    if (slug !== null) {
      assertSlug(slug)
      if (!state.records.some(r => r.slug === slug)) throw new Error('no such project')
    }
    const at = new Date().toISOString()
    const rest = state.assignments.filter(a => a.sessionId !== sessionId)
    await saveState(root, {
      version: 1,
      records: state.records,
      assignments: slug === null ? rest : [...rest, { sessionId, slug, at }],
    })
  })
}

/** All recorded chat→project assignments (newest wins per session). */
export async function listChatProjects(root: string): Promise<ChatAssignment[]> {
  return (await loadFullState(root)).assignments
}

/** Drop assignments for sessions that no longer exist (best-effort caller hook). */
export async function pruneChatProjects(root: string, liveSessionIds: readonly string[]): Promise<void> {
  await withRootLock(root, async () => {
    const state = await loadFullState(root)
    if (liveSessionIds.length === 0) return // empty list = caller error, never wipe
    const live = new Set(liveSessionIds)
    const cutoff = Date.now() - 24 * 3600_000
    // only old assignments can be dropped: a fresh chat may not be in the client's list yet
    const kept = state.assignments.filter(a => live.has(a.sessionId) || Date.parse(a.at) > cutoff)
    if (kept.length !== state.assignments.length) {
      await saveState(root, { version: 1, records: state.records, assignments: kept })
    }
  })
}

export async function getProject(root: string, slug: string): Promise<ProjectDetail | null> {
  assertSlug(slug)
  const records = await listProjects(root)
  const rec = records.find(r => r.slug === slug)
  if (!rec) return null
  let instructions = ''
  try {
    instructions = await readFile(join(root, slug, AGENTS_NAME), 'utf8')
  } catch { /* no AGENTS.md yet */ }
  let knowledge: KnowledgeFile[] = []
  try {
    const files = (await readdir(join(root, slug, KNOWLEDGE_DIR))).filter(f => !f.startsWith('.'))
    knowledge = (await Promise.all(files.map(async f => {
      const st = await stat(join(root, slug, KNOWLEDGE_DIR, f))
      if (st.isDirectory()) return { name: f, size: await treeSize(join(root, slug, KNOWLEDGE_DIR, f)), mtime: st.mtimeMs, dir: true }
      if (!st.isFile()) return null
      return { name: f, size: st.size, mtime: st.mtimeMs }
    }))).filter(Boolean) as KnowledgeFile[]
  } catch { /* no knowledge dir yet */ }
  return { ...rec, instructions, knowledge, goal: await readGoal(root, slug) }
}

/** Recursive file list (relative paths, '/'-separated) and total size of a folder. */
async function walk(dir: string, rel = ''): Promise<string[]> {
  const out: string[] = []
  for (const e of await readdir(join(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) out.push(...await walk(dir, r))
    else if (e.isFile()) out.push(r)
  }
  return out
}
async function treeSize(dir: string): Promise<number> {
  let n = 0
  for (const f of await walk(dir)) n += (await stat(join(dir, f))).size
  return n
}

export type CreateResult = { slug: string; name: string; description: string; createdAt: string }

export async function createProject(
  root: string, name: string, description: string,
): Promise<CreateResult> {
  if (typeof name !== 'string' || typeof description !== 'string') throw new Error('name and description must be strings')
  if (description.length > 500) throw new Error('description too long (max 500)')
  return withRootLock(root, async () => {
    const state = await loadFullState(root)
    checkProjectCount(state.records.length)
    await checkQuota(root, description.length)
    const slugs = new Set(state.records.map(r => r.slug))
    let slug = slugify(name)
    if (slugs.has(slug)) {
      // find first free variant (inside the lock: no TOCTOU against concurrent creates)
      let n = 2
      const base = slug
      const next = () => `${base.slice(0, 60 - String(n).length - 1)}-${n}`
      while (slugs.has(next())) n++
      slug = next()
    }
    const dir = join(root, slug)
    await mkdir(join(dir, KNOWLEDGE_DIR), { recursive: true })
    await writeFile(join(dir, AGENTS_NAME), DEFAULT_AGENTS)
    const createdAt = new Date().toISOString()
    if (description.trim()) {
      await writeFile(join(dir, 'README.md'), description.trim() + '\n')
    }
    state.records.push({ slug, name: name.trim(), description: description.trim() || undefined, createdAt })
    await saveState(root, state)
    return { slug, name: name.trim(), description: description.trim(), createdAt }
  })
}

export async function deleteProject(root: string, slug: string): Promise<void> {
  assertSlug(slug)
  await withRootLock(root, async () => {
    const state = await loadFullState(root)
    if (!state.records.some(r => r.slug === slug)) throw new Error('no such project')
    state.records = state.records.filter(r => r.slug !== slug)
    // chats assigned to a deleted project fall out of it (cwd stays; the client
    // then shows them as plain chats until moved again)
    state.assignments = state.assignments.filter(a => a.slug !== slug)
    await saveState(root, state)
    // recoverable for 14 days (gcRoot purges): a prompt-injected or mistaken delete is not final
    await mkdir(join(root, '.trash'), { recursive: true })
    await rename(join(root, slug), join(root, '.trash', `${slug}-${Date.now()}`)).catch(() => rm(join(root, slug), { recursive: true, force: true }))
    invalidateUsage(root)
  })
}

export async function setStarred(root: string, slug: string, starred: boolean): Promise<ProjectRecord | null> {
  return setFlag(root, slug, { starred })
}

/** Archive hides a project from the sidebar and main list (files untouched); archiving also unpins. */
export async function setArchived(root: string, slug: string, archived: boolean): Promise<ProjectRecord | null> {
  return setFlag(root, slug, archived ? { archived: true, starred: false } : { archived: false })
}

async function setFlag(root: string, slug: string, patch: Partial<Pick<ProjectRecord, 'starred' | 'archived'>>): Promise<ProjectRecord | null> {
  assertSlug(slug)
  return withRootLock(root, async () => {
    const state = await loadFullState(root)
    const rec = state.records.find(r => r.slug === slug)
    if (!rec) return null
    Object.assign(rec, patch)
    await saveState(root, state)
    return rec
  })
}

export async function setInstructions(root: string, slug: string, text: string): Promise<void> {
  assertSlug(slug)
  const rec = (await listProjects(root)).find(r => r.slug === slug)
  if (!rec) throw new Error('no such project')
  if (text.length > INSTRUCTIONS_MAX) throw new Error(instructionsTooLarge())
  await withRootLock(root, async () => {
    await snapshotFile(root, slug, AGENTS_NAME)
    await writeFile(join(root, slug, AGENTS_NAME), text)
  })
}

/** Patch name and/or description (description also lives in README.md). */
export async function renameProject(
  root: string, slug: string, patch: { name?: string; description?: string },
): Promise<ProjectRecord> {
  assertSlug(slug)
  return withRootLock(root, async () => {
    const state = await loadFullState(root)
    const rec = state.records.find(r => r.slug === slug)
    if (!rec) throw new Error('no such project')
    if (patch.name !== undefined) {
      if (typeof patch.name !== 'string') throw new Error('name must be a string')
      const name = patch.name.trim()
      if (!name || name.length > 60) throw new Error('name must be 1-60 chars')
      rec.name = name
    }
    if (patch.description !== undefined) {
      const d = patch.description.trim()
      rec.description = d || undefined
      if (d) await writeFile(join(root, slug, 'README.md'), d + '\n')
      else await rm(join(root, slug, 'README.md'), { force: true })
    }
    await saveState(root, state)
    return rec
  })
}

/** Copy a file (or directory) into <root>/<slug>/knowledge/. Returns the stored name. */
export async function importKnowledge(
  root: string, slug: string, src: string,
): Promise<string> {
  assertSlug(slug)
  const rec = (await listProjects(root)).find(r => r.slug === slug)
  if (!rec) throw new Error('no such project')
  const destDir = join(root, slug, KNOWLEDGE_DIR)
  await mkdir(destDir, { recursive: true })
  const name = basename(src)
  const dest = join(destDir, name)
  // symlinks are refused: they would point outside the project and be followed by search/read
  const srcStat = await lstat(src)
  if (srcStat.isSymbolicLink()) throw new Error('symlinks are not allowed')
  if (srcStat.isFile()) checkFileSize(srcStat.size)
  await checkQuota(root, srcStat.isDirectory() ? await treeSize(src) : srcStat.size)
  // overwrite silently — re-uploading the same file is an update
  await cp(src, dest, { recursive: true, filter: async (s) => !(await lstat(s)).isSymbolicLink() })
  invalidateUsage(root)
  return name
}

/** A knowledge file name: plain, or a relative path from a folder upload. Every segment is a plain
 *  name (not empty, no leading dot so no `..`), no backslash, no NUL. */
export function validKnowledgeName(name: unknown): name is string {
  return typeof name === 'string' && !!name && !/[\\\0]/.test(name) && name.split('/').every(x => x && !x.startsWith('.'))
}

/** A (symlinked) folder inside knowledge/ must not lead out of the project: realpath the directory. */
export async function assertInsideKnowledge(root: string, slug: string, dir: string): Promise<void> {
  const base = await realpath(join(root, slug, KNOWLEDGE_DIR)).catch(() => null)
  if (base === null) return // no knowledge dir yet: nothing to escape through
  const real = await realpath(dir).catch(() => null)
  if (real !== null && real !== base && !real.startsWith(base + '/')) throw new Error('invalid file name')
}

export async function deleteKnowledge(
  root: string, slug: string, name: string,
): Promise<void> {
  assertSlug(slug)
  const rec = (await listProjects(root)).find(r => r.slug === slug)
  if (!rec) throw new Error('no such project')
  if (!validKnowledgeName(name)) throw new Error('invalid file name')
  const target = join(root, slug, KNOWLEDGE_DIR, ...name.split('/'))
  await assertInsideKnowledge(root, slug, dirname(target))
  await rm(target, { recursive: true, force: true })
  invalidateUsage(root)
}

// ---------------------------------------------------------------------------
// Knowledge search: BM25 over a per-project incremental index
// (<slug>/.index/search.v1.json). Extraction/indexing/scoring live in
// src/search.ts and run in a worker thread (src/search-worker.ts) so a big
// knowledge base never blocks the event loop. Data files (csv/json/...) are
// NOT searched. ponytail: keyword ranking; add embeddings if synonym misses hurt.
// ---------------------------------------------------------------------------
export type SearchHit = { file: string; chunk: number; score: number; text: string }

const SEARCH_TIMEOUT_MS = 60_000
const searchQueues = new Map<string, Promise<unknown>>() // one worker job at a time per root

function runSearchWorker(root: string, slug: string, query: string, limit: number, maxIndexBytes: number) {
  return new Promise<{ hits: SearchHit[]; skipped: { count: number; examples: string[] }; reindexed: number }>((res, rej) => {
    const w = new Worker(new URL('./search-worker.js', import.meta.url), { workerData: { root, slug, query, limit, maxIndexBytes }, resourceLimits: { maxOldGenerationSizeMb: 512 } })
    const timer = setTimeout(() => { w.terminate(); rej(new Error('search timed out (index still building? retry shortly)')) }, SEARCH_TIMEOUT_MS)
    const done = (f: () => void) => { clearTimeout(timer); f() }
    w.once('message', m => done(() => { w.terminate(); m.ok ? res(m.r) : rej(new Error(m.error)) }))
    w.once('error', e => done(() => rej(new Error(`search worker failed: ${e.message}`))))
    w.once('exit', c => done(() => rej(new Error(`search worker exited (code ${c})`))))
  })
}

export async function searchKnowledge(
  root: string, slug: string, query: string, limit = 5,
) {
  assertSlug(slug)
  if (!(await listProjects(root)).some(r => r.slug === slug)) throw new Error('no such project')
  if (!/[\p{L}\p{N}]{2,}|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(query)) throw new Error('empty query')
  const prev = searchQueues.get(root) ?? Promise.resolve()
  const job = prev.catch(() => {}).then(async () => {
    // the index counts against the quota: it may grow only into the headroom left (past that it is not saved)
    let cap = Infinity
    if (limits().bytes) {
      const own = (await stat(join(root, slug, '.index', 'search.v1.json')).catch(() => null))?.size ?? 0
      cap = own + Math.max(0, limits().bytes - await rootUsage(root))
    }
    try { return await runSearchWorker(root, slug, query, limit, cap) } finally { invalidateUsage(root) }
  })
  searchQueues.set(root, job.catch(() => {}))
  return job
}

// --- orphan GC ---------------------------------------------------------------
const lastGc = new Map<string, number>()

/** Remove abandoned upload parts (>7d) and stale PDF text caches. Best-effort. */
export async function gcRoot(root: string): Promise<void> {
  const week = Date.now() - 7 * 86400_000
  for (const t of await readdir(join(root, '.trash')).catch(() => [] as string[])) {
    const at = Number(/-(\d{10,})$/.exec(t)?.[1]) // deletion time is in the name (rename keeps the old mtime)
    if (at && at < Date.now() - 14 * 86400_000) await rm(join(root, '.trash', t), { recursive: true, force: true })
  }
  for (const slug of await readdir(root).catch(() => [] as string[])) {
    if (!isValidSlug(slug)) continue
    const kd = join(root, slug, KNOWLEDGE_DIR)
    for (const f of await readdir(kd, { recursive: true }).catch(() => [] as string[])) {
      if (!basename(f).startsWith('.parts-')) continue
      const st = await stat(join(kd, f)).catch(() => null)
      if (st && st.mtimeMs < week) await rm(join(kd, f), { force: true })
    }
    const idx = join(root, slug, '.index')
    for (const f of await readdir(idx).catch(() => [] as string[])) {
      // <name with / as __>.<size>.<mtimeMs>.txt
      if (f.endsWith('.tmp')) { // leftovers of an interrupted index write
        const t = await stat(join(idx, f)).catch(() => null)
        if (t && t.mtimeMs < Date.now() - 3600_000) await rm(join(idx, f), { force: true })
        continue
      }
      const m = /^(.*)\.(\d+)\.(\d+)\.txt$/.exec(f)
      if (!m) continue // search.v1.json and anything else stays
      const st = await stat(join(kd, m[1].replaceAll('__', '/'))).catch(() => null)
      if (!st || st.size !== Number(m[2]) || Math.floor(st.mtimeMs) !== Number(m[3])) await rm(join(idx, f), { force: true })
    }
  }
}

/** Fire-and-forget gcRoot, at most once an hour per root. */
export function gcRootLazy(root: string, log: (e: unknown) => void = () => {}): void {
  if (Date.now() - (lastGc.get(root) ?? 0) < 3600_000) return
  lastGc.set(root, Date.now())
  void gcRoot(root).catch(log)
}
