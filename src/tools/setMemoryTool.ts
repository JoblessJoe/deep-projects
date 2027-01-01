import { auditTool } from '../audit/index.js'
import { setNotes } from '../projects/index.js'
import { renderAsJson } from './toolOutput.js'
import type { AgentTool, ToolContext } from './toolTypes.js'

export function createSetMemoryTool(ctx: ToolContext): AgentTool {
  return {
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
      render: renderAsJson,
    },
    execute: async (args: { slug: string; text: string }) => {
      const notes = await setNotes(ctx.root(), args.slug, args.text)
      auditTool(ctx.root(), 'memory-set', args.slug, { size: args.text.length })
      return { ok: true, notes }
    },
  }
}
