// Small per-project edits: pin, archive, instructions, name and description.
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { writeFileAtomically } from './atomicWrite.js'
import { AGENTS_NAME, INSTRUCTIONS_MAX, instructionsTooLarge } from './constants.js'
import { snapshotFile } from './fileHistory.js'
import { listProjects, loadFullState, saveState } from './projectState.js'
import { withRootLock } from './rootLock.js'
import { assertSlug } from './slug.js'
import type { ProjectRecord } from './types.js'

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
    await writeFileAtomically(join(root, slug, AGENTS_NAME), text)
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
      if (d) await writeFileAtomically(join(root, slug, 'README.md'), d + '\n')
      else await rm(join(root, slug, 'README.md'), { force: true })
    }
    await saveState(root, state)
    return rec
  })
}
