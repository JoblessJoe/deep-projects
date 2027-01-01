import { auditTool } from '../audit/index.js'
import { deleteProject } from '../projects/index.js'
import { chatsInProject } from '../scope/index.js'
import { renderAsJson } from './toolOutput.js'
import type { AgentTool, ToolContext } from './toolTypes.js'

export function createDeleteProjectTool(ctx: ToolContext): AgentTool {
  return {
    name: 'projects_delete',
    description: 'Delete a dsh-project: removes its folder (instructions, knowledge files) and metadata. Existing sessions are kept. IRREVERSIBLE: only call after the user explicitly asked to delete this project; refuses while any chat is working inside it.',
    parameters: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Project slug to delete.' },
        confirm: { type: 'boolean', description: 'Must be true: the user explicitly asked to delete this project.' },
      },
      required: ['slug', 'confirm'],
    },
    output: {
      schema: {
        type: 'object',
        properties: { ok: { type: 'boolean' } },
        required: ['ok'],
      },
      render: renderAsJson,
    },
    execute: async (args: { slug: string; confirm?: boolean }) => {
      if (args.confirm !== true) throw new Error('refused: confirm must be true, and only after the user explicitly asked to delete this project. Ask the user first.')
      const n = chatsInProject(ctx.liveCwds(), ctx.root(), args.slug)
      if (n > 0) throw new Error(`refused: ${n} chat(s) are working inside this project (possibly this one). Ask the user to delete it from the projects UI instead.`)
      await deleteProject(ctx.root(), args.slug)
      auditTool(ctx.root(), 'delete', args.slug)
      return { ok: true }
    },
  }
}
