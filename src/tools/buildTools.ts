// The nine agent-facing tools, bound to a projects root.
import { ReadOnlyError, resolveShared, sharingOn, userOfRoot } from '../sharing/index.js'
import { createAddKnowledgeTool } from './addKnowledgeTool.js'
import { createAddNoteTool } from './addNoteTool.js'
import { createCreateProjectTool } from './createProjectTool.js'
import { createDeleteProjectTool } from './deleteProjectTool.js'
import { createListProjectsTool } from './listProjectsTool.js'
import { createReadProjectTool } from './readProjectTool.js'
import { createSearchKnowledgeTool } from './searchKnowledgeTool.js'
import { createSetMemoryTool } from './setMemoryTool.js'
import { createUpdateProjectTool } from './updateProjectTool.js'
import type { AgentTool, ToolContext } from './toolTypes.js'

/** Tools that accept an `owner:slug` project shared with this chat's user. */
const READ_SHARED = new Set(['projects_read', 'projects_search_knowledge'])

export function buildTools(rootArg: string | (() => string | null), liveCwds: () => string[] = () => []): AgentTool[] {
  // A null root (per-user scoping on, chat outside the user root) must refuse,
  // never touch the shared root.
  const root = (): string => {
    const r = typeof rootArg === 'function' ? rootArg() : rootArg
    if (r === null) throw new Error('no projects access for this chat (outside the per-user projects scope)')
    return r
  }
  // Read tools accept `owner:slug` for a project shared with this chat's user (member role checked
  // on every call); everything else is refused for such a slug in the wrapper below.
  const target: ToolContext['target'] = async (ref) =>
    ref.includes(':') && sharingOn() ? resolveShared(userOfRoot(root()), ref) : { root: root(), slug: ref }
  const ctx: ToolContext = { root, target, liveCwds }

  const tools = [
    createListProjectsTool(ctx),
    createCreateProjectTool(ctx),
    createReadProjectTool(ctx),
    createUpdateProjectTool(ctx),
    createSearchKnowledgeTool(ctx),
    createAddKnowledgeTool(ctx),
    createAddNoteTool(ctx),
    createSetMemoryTool(ctx),
    createDeleteProjectTool(ctx),
  ]
  return tools.map(refuseSharedProjects)
}

/** Single choke point: a mutating tool never acts on a shared (`owner:slug`) project. */
function refuseSharedProjects(tool: AgentTool): AgentTool {
  if (READ_SHARED.has(tool.name)) return tool
  const run = tool.execute
  tool.execute = async (args: any) => {
    if (typeof args?.slug === 'string' && args.slug.includes(':')) throw new ReadOnlyError()
    return run(args)
  }
  return tool
}
