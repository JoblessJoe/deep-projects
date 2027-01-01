import { getProject, readNotes } from '../projects/index.js'
import { renderAsJson } from './toolOutput.js'
import type { AgentTool, ToolContext } from './toolTypes.js'

export function createReadProjectTool(ctx: ToolContext): AgentTool {
  return {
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
      render: renderAsJson,
    },
    execute: async (args: { slug: string }) => {
      const t = await ctx.target(args.slug)
      const project = await getProject(t.root, t.slug)
      if (!project) throw new Error('no such project: ' + args.slug)
      return { ...project, memory: await readNotes(t.root, t.slug) }
    },
  }
}
