import { dispatch, routeTable } from '../routes/index.js'

/** Web routes — the /api channel only exists in web profiles; a tui profile
 *  still gets the agent tools. The /move route (changes a chat's working
 *  directory through dsh's working-directory service, as Agent maintenance so
 *  it never lands mid-turn) is in the table only when that service exists. */
export function registerRoutes(ctx: any, root: string): void {
  if (!ctx.connection?.fetch?.register) return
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
