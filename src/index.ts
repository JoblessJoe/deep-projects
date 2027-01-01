// deep-projects — Claude-Desktop-style Projects for the DeepSeek Harness web GUI.
//
// Host half:
//   * one projects root (default ~/deep-projects, override with DSH_PROJECTS_ROOT)
//   * exact-path JSON routes on the shared /api channel (carrier applies
//     auth + trust before dispatch — no manual checks needed)
//   * nine agent tools, registered per agent on agent/created
//
// Data model: the disk is truth. <root>/<slug>/ holds AGENTS.md (custom
// instructions — auto-loaded natively by the agent in that workspace),
// knowledge/ (user files), README.md (optional). <root>/.projects.json is a
// cache (names, stars, timestamps) reconciled against the directory listing
// on every read.
//
// Layout: projects/ (data on disk) · routes/ (HTTP endpoints) · tools/ (agent tools) ·
// uploads/ · search/ · quota/ · scope/ (per-user roots) · sharing/ · audit/ · http/ · plugin/ (ctx wiring).

import { projectsRoot } from './scope/index.js'
import { registerAgentTools } from './plugin/registerAgentTools.js'
import { registerRoutes } from './plugin/registerRoutes.js'
import { registerUpdateHost } from 'dsh-update-kit/host'

// Re-export the core so the test suite can drive it directly (and so the
// route layer stays the only consumer of dsh ctx).
export * from './projects/index.js'
export { InvalidUserError, USER_NAME_RE, rootForRequest, rootForCwd } from './scope/index.js'
export { buildRoutes, routeTable, dispatch, handleMove } from './routes/index.js'
export { buildTools } from './tools/index.js'
export { activeParts, pruneParts } from './uploads/index.js'

export const inject = ['connection', 'agents', 'workingDirectory']

export function apply(ctx: any): void {
  ctx.effect(() => registerUpdateHost(ctx), 'deep-projects: update restart route')
  const root = projectsRoot()
  console.log(`deep-projects: projects root ${root}`)
  registerRoutes(ctx, root)
  registerAgentTools(ctx, root)
}
