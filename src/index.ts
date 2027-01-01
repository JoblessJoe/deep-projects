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
// Layout: scope.ts (per-user roots) · http.ts (responses, logging) · uploads.ts
// · routes.ts (route table + dispatch + move) · tools.ts (agent tools) · core.ts (data).

import { projectsRoot, rootForCwd, liveCwds } from './scope/index.js'
import { routeTable, dispatch } from './routes/index.js'
import { buildTools } from './tools/index.js'

// Re-export the core so the test suite can drive it directly (and so the
// route layer stays the only consumer of dsh ctx).
export * from './projects/index.js'
export { InvalidUserError, USER_NAME_RE, rootForRequest, rootForCwd } from './scope/index.js'
export { buildRoutes, routeTable, dispatch, handleMove } from './routes/index.js'
export { buildTools } from './tools/index.js'
export { activeParts, pruneParts } from './uploads/index.js'

export const inject = ['connection', 'agents', 'workingDirectory']

export function apply(ctx: any): void {
  const root = projectsRoot()
  console.log(`deep-projects: projects root ${root}`)

  // Web routes — the /api channel only exists in web profiles; a tui profile
  // still gets the agent tools. The /move route (changes a chat's working
  // directory through dsh's working-directory service, as Agent maintenance so
  // it never lands mid-turn) is in the table only when that service exists.
  if (ctx.connection?.fetch?.register) {
    const deps = { agents: ctx.agents, workingDirectory: ctx.workingDirectory, base: root }
    for (const route of routeTable(deps)) {
      ctx.effect(
        () => ctx.connection.fetch.register({
          path: route.path,
          methods: route.methods,
          requestBody: 'buffered',
          fetch: (request: Request): Promise<Response> => dispatch(request, route, root),
        }),
        `deep-projects.route${route.path}`,
      )
    }
  }

  // Tools are per-agent: register on every agent as it is created.
  if (ctx.on && ctx.agents) {
    ctx.on('agent/created', ({ agent }: { agent: any }) => {
      for (const tool of buildTools(() => rootForCwd(agent.session?.header?.cwd, root), () => liveCwds(ctx.agents))) {
        ctx.effect(
          () => agent.ctx.tools.register(tool),
          `deep-projects.tool.${tool.name}`,
        )
      }
    })
    // Agents that already exist at plugin load (e.g. a restart with a live
    // session): register for those too, if the roots() list is available.
    try {
      for (const agent of ctx.agents.roots?.() ?? []) {
        for (const tool of buildTools(() => rootForCwd(agent.session?.header?.cwd, root), () => liveCwds(ctx.agents))) {
          ctx.effect(
            () => agent.ctx.tools.register(tool),
            `deep-projects.tool.${tool.name}`,
          )
        }
      }
    } catch { /* roots() unavailable — agent/created covers the rest */ }
  }
}
