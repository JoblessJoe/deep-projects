import { searchKnowledge } from '../projects/index.js'
import { renderAsJson } from './toolOutput.js'
import type { AgentTool, ToolContext } from './toolTypes.js'

export function createSearchKnowledgeTool(ctx: ToolContext): AgentTool {
  return {
    name: 'projects_search_knowledge',
    description: "Search a project's knowledge documents (md, txt, html, PDF) and return the best matching passages with file names. Use this first for questions about uploaded docs/lecture slides. Large data files (csv, json, xlsx...) are not searched: analyse those with code (python/duckdb) straight from <project>/knowledge/.",
    parameters: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Project slug.' },
        query: { type: 'string', description: 'Keywords to look for.' },
        limit: { type: 'number', description: 'Max passages (default 5).' },
      },
      required: ['slug', 'query'],
    },
    output: {
      schema: {
        type: 'object',
        properties: { ok: { type: 'boolean' }, hits: { type: 'array' }, skipped: { type: 'array' } },
        required: ['ok', 'hits'],
      },
      render: renderAsJson,
    },
    execute: async (args: { slug: string; query: string; limit?: number }) => {
      const t = await ctx.target(args.slug)
      const r = await searchKnowledge(t.root, t.slug, args.query, args.limit ?? 5)
      return { ok: true, ...r }
    },
  }
}
