// Active piece uploads, for the dock: lets any tab (or a reloaded page) see an upload it didn't start.
// `root` scopes the dock: per-user scoping must never show one user's uploads to another.
export const activeParts = new Map<string, { slug: string; name: string; got: number; n: number; total: number; chunk: number; at: number; root: string }>()

/** Drop dock entries that got no data for 90 s (abandoned uploads). Called on every upload call and on /uploads. */
export function pruneParts(): void {
  const now = Date.now()
  for (const [k, v] of activeParts) if (now - v.at > 90_000) activeParts.delete(k)
}
