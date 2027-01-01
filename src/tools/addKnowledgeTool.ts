import { realpath } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { auditTool } from '../audit/index.js'
import { importKnowledge } from '../projects/index.js'
import { userRoot } from '../scope/index.js'
import { renderAsJson } from './toolOutput.js'
import type { AgentTool, ToolContext } from './toolTypes.js'

export function createAddKnowledgeTool(ctx: ToolContext): AgentTool {
  return {
    name: 'projects_add_knowledge',
    description: 'Copy an existing file (or directory) from disk into a project\'s knowledge/ folder so future chats in that workspace can read it.',
    parameters: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Project slug.' },
        source: { type: 'string', description: 'Absolute path of the file or directory to copy.' },
      },
      required: ['slug', 'source'],
    },
    output: {
      schema: {
        type: 'object',
        properties: { ok: { type: 'boolean' }, name: { type: 'string' } },
        required: ['ok', 'name'],
      },
      render: renderAsJson,
    },
    execute: async (args: { slug: string; source: string }) => {
      const source = await resolveSourcePath(ctx.root(), args.source)
      const name = await importKnowledge(ctx.root(), args.slug, source)
      auditTool(ctx.root(), 'knowledge-import', args.slug, { name })
      return { ok: true, name }
    },
  }
}

/** Scoped: the tool runs with server rights, so only the user's own tree may be copied. */
async function resolveSourcePath(root: string, source: string): Promise<string> {
  if (userRoot() === '') return source
  // real paths: a symlinked parent dir must not lead out of the user's tree
  const own = (await realpath(dirname(root)).catch(() => dirname(root))) + '/'
  const real = await realpath(resolve(source)).catch(() => { throw new Error('source not found') })
  if (!real.startsWith(own)) throw new Error('source must be inside your own folder')
  return real
}
