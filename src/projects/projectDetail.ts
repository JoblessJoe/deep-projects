// Full view of one project: record + instructions + goal + knowledge files.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { AGENTS_NAME } from './constants.js'
import { listKnowledgeFiles } from './knowledgeFiles.js'
import { readGoal } from './projectMemory.js'
import { listProjects } from './projectState.js'
import { assertSlug } from './slug.js'
import type { ProjectDetail } from './types.js'

export async function getProject(root: string, slug: string): Promise<ProjectDetail | null> {
  assertSlug(slug)
  const records = await listProjects(root)
  const rec = records.find(r => r.slug === slug)
  if (!rec) return null
  let instructions = ''
  try {
    instructions = await readFile(join(root, slug, AGENTS_NAME), 'utf8')
  } catch { /* no AGENTS.md yet */ }
  const knowledge = await listKnowledgeFiles(root, slug)
  return { ...rec, instructions, knowledge, goal: await readGoal(root, slug) }
}
