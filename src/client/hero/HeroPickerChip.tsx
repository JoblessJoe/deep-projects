import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { IconFolderCloseRegular as FolderClosedIcon, IconFolderOpenRegular as FolderOpenIcon, IconChevronDownOutlineRegular as ChevronIcon, IconGoalOutlineRegular as ProjectIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { setHeroMenu, useHeroMenuOpen } from './heroMenuState.js'
import { useLiveProjects } from './useLiveProjects.js'
import { workspaceTitle } from './workspaces.js'
import { projectOfSession } from '../sessions/sessionRows.js'
import { appCtx } from '../state/appContext.js'
import { useAssignments } from '../state/chatAssignments.js'
import type { SessionRow, WorkspaceItem } from '../types.js'

/** Chip in place of dsh's workspace chip: the chat's project or workspace. */
export function HeroPickerChip(props: PropsRuntime<'conversation.hero.options'>): ReactNode {
  const { sessionId, useSessions } = props
  const row = useSessions(s => s.byId[sessionId] as SessionRow | undefined)
  const projects = useLiveProjects()
  useAssignments() // re-render when a move records a new assignment
  const open = useHeroMenuOpen()
  const wsList = (appCtx?.get('workspaces') as any)?.list
  const ws = useSyncExternalStore((cb) => wsList?.subscribe(cb) ?? (() => {}), () => wsList?.getSnapshot())
  const tc = appCtx!.locale.bind('conversation') as (k: string) => string
  const project = projectOfSession(projects, row)
  const workspace = project ? undefined : (ws?.items as WorkspaceItem[] | undefined)?.find(w => w.sessionIds.includes(sessionId))
  const label = project?.name
    ?? (workspace ? workspaceTitle(workspace.title, tc('workspace.defaultName')) : tc('hero.chooseWorkspace'))
  return (
    <button
      className="dshpx-hero-chip"
      type="button"
      aria-label={tc('hero.chooseWorkspace')}
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={(e) => { setHeroMenu(!open, e.currentTarget, project ? 'p:' + project.slug : workspace?.workspaceId) }}
    >
      {project ? <ProjectIcon size={16} /> : workspace ? <FolderOpenIcon size={16} /> : <FolderClosedIcon size={16} />}
      <span>{label}</span>
      <ChevronIcon size={12} className="dshpx-hero-chevron" />
    </button>
  )
}
