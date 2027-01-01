import { resolve } from 'node:path'

/** Working directories of all live chats (from dsh ctx.agents). */
export function liveCwds(agents: any): string[] {
  try {
    return [...(agents?.roots?.() ?? [])].map((a: any) => a?.session?.header?.cwd).filter((c: unknown): c is string => typeof c === 'string')
  } catch { return [] }
}

/** How many of these cwds are inside <root>/<slug>. */
export function chatsInProject(cwds: string[], root: string, slug: string): number {
  const dir = resolve(root, slug)
  return cwds.filter((c) => { const r = resolve(c); return r === dir || r.startsWith(dir + '/') }).length
}
