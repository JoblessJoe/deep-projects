import type { Context as ClientContext } from '@deepseek-ai/cordis'

/** Swap the component of dsh's registered entry for `name`; undo on dispose.
 *  If dsh renames or removes the slot, say so loudly — the feature then
 *  degrades silently (greyed-out input / stock picker) otherwise. */
export function wrapStockSlot(ctx: ClientContext, name: string, wrap: (c: any) => any): () => void {
  let entry: any
  let original: unknown
  let timer: ReturnType<typeof setTimeout> | undefined
  let tries = 0
  let warned = false
  const attempt = (): void => {
    entry = (ctx.slots as any).entriesOfSlot?.(name)?.[0]
    if (!entry) {
      if (++tries < 40) { timer = setTimeout(attempt, 250); return }
      if (!warned) {
        warned = true
        console.warn(`deep-projects: slot "${name}" never appeared (waited ~10s) — the related project feature will not activate. A dsh update likely renamed or removed it.`)
      }
      return
    }
    original = entry.component
    entry.component = wrap(original)
  }
  attempt()
  return () => { clearTimeout(timer); if (entry && original) entry.component = original }
}
