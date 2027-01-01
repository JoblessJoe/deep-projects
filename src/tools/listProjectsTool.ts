import { listProjects } from '../projects/index.js'
import { sharedWithMe, sharingOn, userOfRoot } from '../sharing/index.js'
import { projectRecordSchema, renderAsJson } from './toolOutput.js'
import type { AgentTool, ToolContext } from './toolTypes.js'

export function createListProjectsTool(ctx: ToolContext): AgentTool {
  return {
    name: 'projects_list',
    description: 'List projects: named workspaces (each with AGENTS.md instructions and a knowledge/ folder) that group related chats. Returns slug, name, description, star state, and archived flag (archived projects are hidden from the UI but still listed here).',
    parameters: { type: 'object', properties: {} },
    output: {
      schema: {
        type: 'object',
        properties: { projects: { type: 'array', items: projectRecordSchema } },
        required: ['projects'],
      },
      render: renderAsJson,
    },
    execute: async () => {
      const me = sharingOn() ? userOfRoot(ctx.root()) : null
      return { projects: await listProjects(ctx.root()), ...(me ? { shared: await sharedWithMe(me) } : {}) }
    },
  }
}
