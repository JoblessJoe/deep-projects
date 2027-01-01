import type { Context as ClientContext } from '@deepseek-ai/cordis'

/** Keeps long submenus inside the window: caps and scrolls any that overflow the top, and tracks the pointer triangle. */
export function registerSubmenuFit(ctx: ClientContext): void {
  // dsh's submenus hang upward from the parent menu with no height cap, so a
  // long project list runs off the top of the window. Cap any submenu that
  // overflows the top and let it scroll.
  ctx.effect(() => {
    const fit = (): void => {
      for (const el of document.querySelectorAll<HTMLElement>('[role="menu"][class*="_submenu"]')) {
        let r = el.getBoundingClientRect()
        if (r.top < 12) {
          el.style.maxHeight = Math.max(120, r.bottom - 12) + 'px'
          el.style.overflowY = 'auto'
          r = el.getBoundingClientRect()
        }
        const wrap = el.parentElement
        if (!wrap) continue
        const w = wrap.getBoundingClientRect()
        wrap.style.setProperty('--dshpx-row-h', w.height + 'px')
        wrap.style.setProperty('--dshpx-tri-h', Math.max(w.height, w.bottom - r.top) + 'px')
      }
    }
    // Triangle apex follows the pointer while it is on the submenu's own row.
    const track = (e: PointerEvent): void => {
      // The triangle itself is part of the row's wrapper, so match the wrapper
      // and only move the apex while the pointer is inside the row's own box.
      const wrap = (e.target as Element | null)?.closest?.<HTMLElement>('[class*="_itemWrap"]')
      if (!wrap?.querySelector(':scope > [class*="_submenu"]')) return
      const r = wrap.getBoundingClientRect()
      if (e.clientY < r.top || e.clientY > r.bottom || e.clientX > r.right) return
      wrap.style.setProperty('--dshpx-tri-x', Math.max(0, e.clientX - r.left) + 'px')
    }
    document.addEventListener('pointermove', track, true)
    // Coalesce to one fit per animation frame (the observer sees every DOM
    // mutation app-wide; fit() walks all open submenus and reads rects).
    let raf = 0
    const schedule = (): void => {
      if (raf) return
      raf = requestAnimationFrame(() => { raf = 0; fit() })
    }
    const mo = new MutationObserver(schedule)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => { if (raf) cancelAnimationFrame(raf); mo.disconnect(); document.removeEventListener('pointermove', track, true) }
  }, 'deep-projects: submenu fit')
}
