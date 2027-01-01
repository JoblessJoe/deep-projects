import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import { getJson } from '../api/hostApi.js'
import { ProjectsPanelIcon } from '../components/ProjectsPanelIcon.js'
import { PinnedProjectPanel } from '../pages/PinnedProjectPanel.js'
import { PANEL_ID } from './pluginConstants.js'
import { mountSidebarSeat, seatMounted } from '../sidebar/mountSidebarSeat.js'
import { projectsChangedListeners } from '../state/projectsChanged.js'
import { selectProject } from '../state/selection.js'
import type { ProjectRow, Translate } from '../types.js'
import { mountUploadDock } from '../uploads/mountUploadDock.js'

/** Sidebar launcher, pinned-project group, upload dock and the fallback pinned rows. */
export function registerSidebar(ctx: ClientContext, t: Translate): void {
  // Pinnable sidebar launcher — the shell's built-in pin system
  // (sidebar.panellist.actions / "More" menu) shows/hides this row.
  ctx.effect(() => {
    ctx.slots.inject('sidebar.panellist', () =>
      ctx.slots.register(
        { name: 'sidebar.panellist', id: PANEL_ID, order: 20, label: () => t('nav'), locale: 'projects' },
        ProjectsPanelIcon,
      ),
    )
  }, 'deep-projects: sidebar')

  // Pinned projects as a collapsible group between the panel rows and the
  // workspace list (see mountSidebarSeat).
  ctx.effect(mountSidebarSeat, 'deep-projects: sidebar projects')
  ctx.effect(mountUploadDock, 'deep-projects: upload dock')

  // The sidebar "Projects" row always lands on the tiles, even when the panel
  // is already open on a project (dsh does nothing on a re-select).
  ctx.effect(() => {
    const onClick = (e: MouseEvent): void => {
      const row = (e.target as Element | null)?.closest?.('button, a, [role="button"], [role="menuitem"]')
      if (row?.querySelector('.dshpx-nav-icon')) selectProject(null)
    }
    document.addEventListener('click', onClick, true)
    return () => { document.removeEventListener('click', onClick, true) }
  }, 'deep-projects: projects row resets to tiles')

  // Until the sidebar seat mounts (or if it never can), each pinned project is a
  // plain panel row under "Projects" that opens its project page. No chat tree.
  ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => {
    let disposers: Array<() => void> = []
    let live = true
    const clear = () => { for (const off of disposers) off(); disposers = [] }
    const sync = () => {
      getJson('list').then((d) => {
        if (!live) return
        clear()
        if (seatMounted) return
        const pinned: ProjectRow[] = (Array.isArray(d?.projects) ? d.projects : []).filter((p: ProjectRow) => p.starred && !p.archived)
        pinned.forEach((p, i) => {
          const id = (PANEL_ID + ':' + p.slug) as MainPanelId
          const Panel = () => <PinnedProjectPanel slug={p.slug} />
          disposers.push(ctx.slots.register({ name: 'main', key: id, locale: 'projects' } as any, Panel as any))
          disposers.push(ctx.slots.register({ name: 'sidebar.panellist', id, order: 21 + i, label: () => p.name, locale: 'projects' } as any, ProjectsPanelIcon as any))
        })
      }).catch(() => {})
    }
    sync()
    projectsChangedListeners.add(sync)
    return () => { live = false; projectsChangedListeners.delete(sync); clear() }
  }), 'deep-projects: sidebar rows (stock dsh)')
}
