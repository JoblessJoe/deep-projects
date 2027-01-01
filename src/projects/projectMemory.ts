// Project memory and goal, both stored in AGENTS.local.md (auto-loaded into every chat).
import { readFile, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import {
  GOAL_CLOSE, GOAL_MAX, GOAL_OPEN, LEGACY_NOTES, MEMORY_HEADER, MEMORY_MAX, MEMORY_NAME,
} from './constants.js'
import { writeFileAtomically } from './atomicWrite.js'
import { snapshotFile } from './fileHistory.js'
import { stripMarkers } from './memoryText.js'
import { listProjects } from './projectState.js'
import { withRootLock } from './rootLock.js'
import { assertSlug } from './slug.js'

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
      await writeFileAtomically(path, MEMORY_HEADER + '\n' + legacy.trimEnd() + '\n')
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
  await writeFileAtomically(path, next)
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
