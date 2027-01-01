import { auditTool } from '../audit/index.js'
import {
  DESCRIPTION_MAX, GOAL_MAX, INSTRUCTIONS_MAX, NAME_MAX, instructionsTooLarge, listProjects,
  renameProject, setArchived, setGoal, setInstructions, setStarred,
} from '../projects/index.js'
import { renderAsJson } from './toolOutput.js'
import type { AgentTool, ToolContext } from './toolTypes.js'

type UpdateArgs = {
  slug: string; name?: string; description?: string; goal?: string
  instructions?: string; pinned?: boolean; archived?: boolean
}

export function createUpdateProjectTool(ctx: ToolContext): AgentTool {
  return {
    name: 'projects_update',
    description: "Change a dsh-project's settings: name, description, goal, custom instructions (replaces AGENTS.md), pinned, and/or archived state. Pass only the fields to change. For memories use projects_add_note / projects_set_memory instead.",
    parameters: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Project slug from projects_list.' },
        name: { type: 'string', description: 'New display name (1-60 chars).' },
        description: { type: 'string', description: 'New one-line description (empty clears it).' },
        goal: { type: 'string', description: 'What the project is for / what done looks like (empty clears it). Shown to every chat in the project.' },
        instructions: { type: 'string', description: 'Full new AGENTS.md content (replaces it; max 32 KB; read it with projects_read first). The old version is kept in .history/.' },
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
      render: renderAsJson,
    },
    execute: async (args: UpdateArgs) => {
      await validateUpdate(ctx.root(), args) // everything is checked before anything changes: no half-applied update
      const changed = await applyUpdate(ctx.root(), args)
      auditChanges(ctx.root(), args.slug, changed)
      return { ok: true, changed }
    },
  }
}

async function validateUpdate(root: string, args: UpdateArgs): Promise<void> {
  if (!(await listProjects(root)).some(r => r.slug === args.slug)) throw new Error('no such project: ' + args.slug)
  if (args.name !== undefined && (typeof args.name !== 'string' || !args.name.trim() || args.name.trim().length > NAME_MAX)) throw new Error(`name must be 1-${NAME_MAX} chars`)
  if (args.description !== undefined && (typeof args.description !== 'string' || args.description.trim().length > DESCRIPTION_MAX)) throw new Error(`description too long (max ${DESCRIPTION_MAX})`)
  if (args.goal !== undefined && (typeof args.goal !== 'string' || args.goal.trim().length > GOAL_MAX)) throw new Error(`goal too long (max ${GOAL_MAX} chars)`)
  if (args.instructions !== undefined && (typeof args.instructions !== 'string' || args.instructions.length > INSTRUCTIONS_MAX)) throw new Error(instructionsTooLarge())
}

/** Apply every provided field; returns the names of the fields that were changed. */
async function applyUpdate(root: string, args: UpdateArgs): Promise<string[]> {
  const changed: string[] = []
  if (args.name !== undefined || args.description !== undefined) {
    await renameProject(root, args.slug, { name: args.name, description: args.description })
    if (args.name !== undefined) changed.push('name')
    if (args.description !== undefined) changed.push('description')
  }
  if (args.goal !== undefined) {
    await setGoal(root, args.slug, args.goal)
    changed.push('goal')
  }
  if (args.instructions !== undefined) {
    await setInstructions(root, args.slug, args.instructions)
    changed.push('instructions')
  }
  if (args.pinned !== undefined) {
    if (!(await setStarred(root, args.slug, args.pinned))) throw new Error('no such project: ' + args.slug)
    changed.push('pinned')
  }
  if (args.archived !== undefined) {
    if (!(await setArchived(root, args.slug, args.archived))) throw new Error('no such project: ' + args.slug)
    changed.push('archived')
  }
  return changed
}

const AUDIT_ACTION_FOR_FIELD: Record<string, string> = { name: 'rename', description: 'rename', pinned: 'star', archived: 'archive' }

function auditChanges(root: string, slug: string, changed: string[]): void {
  for (const action of new Set(changed.map((field) => AUDIT_ACTION_FOR_FIELD[field] ?? field))) auditTool(root, action, slug)
}
