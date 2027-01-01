import { auditTool } from '../audit/index.js'
import { appendNote } from '../projects/index.js'
import { renderAsJson } from './toolOutput.js'
import type { AgentTool, ToolContext } from './toolTypes.js'

export function createAddNoteTool(ctx: ToolContext): AgentTool {
  return {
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
      render: renderAsJson,
    },
    execute: async (args: { slug: string; text: string }) => {
      const notes = await appendNote(ctx.root(), args.slug, args.text, 'agent')
      auditTool(ctx.root(), 'note', args.slug, { size: args.text.length })
      return { ok: true, notes }
    },
  }
}
