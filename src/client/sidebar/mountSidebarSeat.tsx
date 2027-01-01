import { createRoot } from 'react-dom/client'
import { ProjectsSidebarGroup } from './ProjectsSidebarGroup.js'
import { notifyProjectsChanged } from '../state/projectsChanged.js'

// dsh has no plugin seat between the panel rows and the workspace list, so the
// plugin mounts its own React root as the first child of dsh's workspace region.
// ponytail: keyed to dsh's CSS-module class names (regionArea, collapsed). If a
// dsh update renames them, the seat never mounts and pinned projects fall back
// to plain panel rows — say so loudly instead of degrading silently.
export let seatMounted = false

export function setSeatMounted(mounted: boolean): void { seatMounted = mounted }

export function mountSidebarSeat(): () => void {
  const host = document.createElement('div')
  host.className = 'dshpx-seat'
  const root = createRoot(host)
  root.render(<ProjectsSidebarGroup />)
  const started = Date.now()
  let warned = false
  const place = (): void => {
    const region = document.querySelector('[class$="_regionArea"], [class*="_regionArea "]')
    if (!region || host.parentElement === region && region.firstElementChild === host) {
      if (!region && !warned && Date.now() - started > 10_000) {
        warned = true
        console.warn('deep-projects: sidebar seat could not find dsh\'s workspace region (class "*_regionArea") — pinned projects fall back to plain sidebar rows. A dsh update likely renamed it.')
      }
      return
    }
    region.prepend(host) // inside the region: a bare grid child of dsh's scrollArea gets auto-placed over the panel rows
    if (!seatMounted) { setSeatMounted(true); notifyProjectsChanged() }
  }
  place()
  // Coalesce to one check per animation frame: this observer watches every
  // DOM mutation app-wide, and place() is cheap but not free.
  let raf = 0
  const schedule = (): void => {
    if (raf) return
    raf = requestAnimationFrame(() => { raf = 0; place() })
  }
  const mo = new MutationObserver(schedule)
  mo.observe(document.body, { childList: true, subtree: true })
  return () => { if (raf) cancelAnimationFrame(raf); mo.disconnect(); root.unmount(); host.remove(); setSeatMounted(false) }
}
