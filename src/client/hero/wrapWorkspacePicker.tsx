import { useSyncExternalStore, useEffect, useState, useCallback, useMemo } from 'react'
import type { ReactNode } from 'react'
import { IconFolderCloseRegular as FolderClosedIcon, IconGoalOutlineRegular as ProjectIcon, Menu } from '@deepseek-ai/dsh-client-ui-primitives'
import { postJson } from '../api/hostApi.js'
import { heroMenu, setHeroMenu, useHeroMenuOpen } from './heroMenuState.js'
import { SCRATCH_SLUG, buildPickerItems, sortProjectsByRecency, sortWorkspacesByRecency } from './pickerMenuItems.js'
import { useLiveProjects } from './useLiveProjects.js'
import { PANEL_ID } from '../plugin/pluginConstants.js'
import { startProjectChat } from '../sessions/chatActions.js'
import { appCtx } from '../state/appContext.js'
import { useAssignments } from '../state/chatAssignments.js'
import { pendingRequests } from '../state/pendingRequests.js'
import { notifyProjectsChanged } from '../state/projectsChanged.js'
import { selectProject } from '../state/selection.js'
import type { SessionRow, WorkspaceItem } from '../types.js'

// New-chat hero: one picker for dsh workspaces and projects, in dsh's own UI.
// - dsh's workspace chip is hidden (CSS); HeroPickerChip takes its place.
// - The menu lives inside dsh's `conversation.hero.workspace` slot (its
//   component is wrapped), so workspace picks keep dsh's own flow: draft
//   carry-over and the "Add workspace…" folder dialog.
// - dsh greys out its input for a chat outside any workspace, which is every
//   project chat; the wrapped `conversation.composer.bar` lifts that lock.
// ponytail: wrapping swaps the component on dsh's registered slot entry. If a
// dsh update changes that, project chats show dsh's greyed-out input again.
export let scratchRequested = false

/** Wraps dsh's workspace picker: one menu with projects and workspaces. */
export function wrapWorkspacePicker(Stock: (p: any) => ReactNode): (p: any) => ReactNode {
  const empty = new WeakMap<object, object>()
  return function DeepProjectsPicker(props: any): ReactNode {
    useAssignments() // recency sorting uses chat→project assignments
    const ours = useHeroMenuOpen()
    const [adding, setAdding] = useState(false)
    const projects = useLiveProjects()
    const workspaces = props.useWorkspaces((s: { items: WorkspaceItem[] }) => s.items) as WorkspaceItem[]
    const t = appCtx!.locale.bind('projects')
    const close = (): void => { setHeroMenu(false); setShowAll({ projects: false, workspaces: false }); props.onClose() }
    const [showAll, setShowAll] = useState({ projects: false, workspaces: false })
    const sessionsList = (appCtx!.get('sessions') as any).list
    const snap = useSyncExternalStore((cb) => sessionsList.subscribe(cb), () => sessionsList.getSnapshot())
    const rows = useMemo(() => Object.values(snap.byId) as SessionRow[], [snap])
    const scratch = projects.find(p => p.slug === SCRATCH_SLUG)
    useEffect(() => {
      if (!(props.open || ours) || scratch || scratchRequested || projects.length === 0) return
      scratchRequested = true
      void postJson('create', { name: SCRATCH_SLUG }).then(() => { notifyProjectsChanged() }).catch(() => { scratchRequested = false })
    }, [props.open, ours, scratch, projects.length])
    const selectedId = ours ? heroMenu.selected : props.selectedId
    const projectRows = sortProjectsByRecency(projects.filter(p => p.slug !== SCRATCH_SLUG), rows)
    const workspaceRows = sortWorkspacesByRecency(workspaces, snap.byId)
    const items = buildPickerItems({
      t, tWorkspace: props.t, scratch, projectRows, workspaceRows, showAll, selectedId,
    })
    const onSelect = (id: string): void => {
      if (id === '::moreProjects') { setShowAll(v => ({ ...v, projects: !v.projects })); return }
      if (id === '::moreWorkspaces') { setShowAll(v => ({ ...v, workspaces: !v.workspaces })); return }
      close()
      if (id === '::add') setAdding(true)
      else if (id === '::newProject') { pendingRequests.create = true; selectProject(null); appCtx!.layout.selectPanel(PANEL_ID); notifyProjectsChanged() }
      else if (id.startsWith('p:')) { const p = projects.find(x => 'p:' + x.slug === id); if (p?.path) void startProjectChat(p.path) }
      else props.onPick(id)
    }
    // dsh's own picker, fed an empty list, runs only its "Add workspace" flow:
    // with nothing to list it opens the folder dialog straight away.
    const emptyWorkspaces = useCallback(<S,>(sel: (s: any) => S): S => props.useWorkspaces((s: object) => {
      let e = empty.get(s)
      if (!e) { e = { ...s, items: [], phase: 'ready' }; empty.set(s, e) }
      return sel(e)
    }), [props.useWorkspaces])
    return (
      <>
        <Menu
          open={(props.open || ours) && !adding}
          anchor={null}
          items={items}
          footer={[
            { id: '::newProject', label: t('create.title'), icon: <ProjectIcon size={16} /> },
            { id: '::add', label: props.t('menu.addWorkspace'), icon: <FolderClosedIcon size={16} /> },
          ]}
          selectedId={selectedId}
          onSelect={onSelect}
          onClose={close}
          side="bottom"
          portal
          getAnchorRect={() => ((ours ? heroMenu.anchor : props.anchorRef?.current) as HTMLElement | null)?.getBoundingClientRect() ?? null}
        />
        <Stock {...props} open={adding} onClose={() => { setAdding(false) }} useWorkspaces={emptyWorkspaces} />
      </>
    )
  }
}
