import { join } from 'node:path'
import { auditTool } from '../audit/index.js'
import { createProject } from '../projects/index.js'
import { projectRecordSchema, renderAsJson } from './toolOutput.js'
import type { AgentTool, ToolContext } from './toolTypes.js'

export function createCreateProjectTool(ctx: ToolContext): AgentTool {
  return {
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
          project: projectRecordSchema,
          path: { type: 'string' },
        },
        required: ['ok', 'project', 'path'],
      },
      render: renderAsJson,
    },
    execute: async (args: { name: string; description?: string }) => {
      const project = await createProject(ctx.root(), args.name, args.description ?? '')
      auditTool(ctx.root(), 'create', project.slug, { name: project.name })
      return { ok: true, project, path: join(ctx.root(), project.slug) }
    },
  }
}
