import { IconPinFillRegular as PinFillIcon, IconNewChatOutlineRegular as NewChatIcon, IconFolderCloseRegular as FolderClosedIcon, IconGoalOutlineRegular as ProjectIcon, IconChevronDownOutlineRegular as ChevronIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import type { MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives'
import { workspaceTitle } from './workspaces.js'
import { lastActive } from '../sessions/sessionRows.js'
import type { ProjectRow, SessionRow, Translate, WorkspaceItem } from '../types.js'

/** Entries shown per group before "Show all". */
export const PICKER_LIMIT = 5
/** Always-there project for plain chats without files. */
export const SCRATCH_SLUG = 'Chat'

/** Starred first, then most recently active. */
export function sortProjectsByRecency(projects: ProjectRow[], sessions: SessionRow[]): ProjectRow[] {
  return projects
    .map(p => ({ p, at: lastActive(p, sessions) }))
    .sort((x, y) => Number(!!y.p.starred) - Number(!!x.p.starred) || y.at - x.at)
    .map(x => x.p)
}

/** Workspaces by their newest chat. */
export function sortWorkspacesByRecency(workspaces: WorkspaceItem[], sessionsById: Record<string, unknown>): WorkspaceItem[] {
  return [...workspaces]
    .map(w => ({ w, at: Math.max(0, ...w.sessionIds.map(id => (sessionsById[id] as SessionRow | undefined)?.updatedAt ?? 0)) }))
    .sort((x, y) => y.at - x.at).map(x => x.w)
}

/** At most PICKER_LIMIT entries; the selected one stays visible even when it would be cut off. */
function limitVisible<Item>(list: Item[], idOf: (x: Item) => string, all: boolean, selectedId: string | undefined): Item[] {
  if (all || list.length <= PICKER_LIMIT) return list
  const head = list.slice(0, PICKER_LIMIT)
  const sel = list.find(x => idOf(x) === selectedId)
  return sel && !head.includes(sel) ? [...head.slice(0, PICKER_LIMIT - 1), sel] : head
}

/** The "Show all N…" / "Show fewer" row of a group (none when the group fits). */
function showMoreRow(t: Translate, id: string, total: number, expanded: boolean): MenuEntry[] {
  return total <= PICKER_LIMIT ? [] : [{ id, label: expanded ? t('hero.showLess') : t('hero.showAll').replace('{n}', String(total)), icon: <ChevronIcon size={16} /> }]
}

type PickerItemsInput = {
  t: Translate
  tWorkspace: (key: string) => string
  scratch: ProjectRow | undefined
  projectRows: ProjectRow[]
  workspaceRows: WorkspaceItem[]
  showAll: { projects: boolean; workspaces: boolean }
  selectedId: string | undefined
}

/** Compact menu: the always-on "Chat" entry, then only the few most recent
 *  projects and workspaces; "Show all" expands one group in place (no hover
 *  submenus: they are fiddly to hit and break on touch). */
export function buildPickerItems(input: PickerItemsInput): MenuEntry[] {
  const { t, tWorkspace, scratch, projectRows, workspaceRows, showAll, selectedId } = input
  const pRows = limitVisible(projectRows, p => 'p:' + p.slug, showAll.projects, selectedId)
  const wRows = limitVisible(workspaceRows, w => w.workspaceId, showAll.workspaces, selectedId)
  return [
    ...(scratch ? [{ id: 'p:' + SCRATCH_SLUG, label: t('hero.chat'), icon: <NewChatIcon size={16} /> } as MenuEntry] : []),
    ...(projectRows.length === 0 ? [] : [
      { type: 'label', id: 'label:projects', text: t('nav') } as MenuEntry,
      ...pRows.map(p => ({ id: 'p:' + p.slug, label: p.name, icon: p.starred ? <PinFillIcon size={16} /> : <ProjectIcon size={16} /> })),
      ...showMoreRow(t, '::moreProjects', projectRows.length, showAll.projects),
    ]),
    ...(workspaceRows.length === 0 ? [] : [
      { type: 'label', id: 'label:workspaces', text: t('hero.workspaces') } as MenuEntry,
      ...wRows.map(w => ({ id: w.workspaceId, label: workspaceTitle(w.title, tWorkspace('workspace.defaultName')), icon: <FolderClosedIcon size={16} /> })),
      ...showMoreRow(t, '::moreWorkspaces', workspaceRows.length, showAll.workspaces),
    ]),
  ]
}
