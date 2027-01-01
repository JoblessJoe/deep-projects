import { liveCwds, rootForCwd } from '../scope/index.js'
import { buildTools } from '../tools/index.js'

/** Tools are per-agent: register on every agent as it is created, and on the ones that already exist. */
export function registerAgentTools(ctx: any, root: string): void {
  if (!ctx.on || !ctx.agents) return
  const registerFor = (agent: any): void => {
    for (const tool of buildTools(() => rootForCwd(agent.session?.header?.cwd, root), () => liveCwds(ctx.agents))) {
      ctx.effect(
        () => agent.ctx.tools.register(tool),
        `deep-projects.tool.${tool.name}`,
      )
    }
  }
  ctx.on('agent/created', ({ agent }: { agent: any }) => registerFor(agent))
  // Agents that already exist at plugin load (e.g. a restart with a live
  // session): register for those too, if the roots() list is available.
  try {
    for (const agent of ctx.agents.roots?.() ?? []) registerFor(agent)
  } catch { /* roots() unavailable — agent/created covers the rest */ }
}
