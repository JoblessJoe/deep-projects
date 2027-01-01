import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { IconTrashOutlineRegular as TrashIcon, IconEditOutlineRegular as EditIcon, IconUnarchiveOutlineRegular as UnarchiveIcon, IconPinFillRegular as PinFillIcon, IconPinOutlineRegular as PinOutlineIcon, IconNewChatOutlineRegular as NewChatIcon, IconArchiveOutlineRegular as ArchiveIcon, IconFolderOpenRegular as OpenIcon, IconCheckOutlineRegular as CheckIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { postJson } from '../api/hostApi.js'
import { confirmDelete } from '../components/confirmDelete.js'
import { showProject } from '../menus/contextMenus.js'
import { startProjectChat } from '../sessions/chatActions.js'
import { pendingRequests } from '../state/pendingRequests.js'
import { notifyProjectsChanged } from '../state/projectsChanged.js'
import { getSelectedSlug, selectProject } from '../state/selection.js'
import { sharingEnabled } from '../state/sharing.js'
import type { Translate } from '../types.js'

/** Project "…" menu (open, new chat, edit, share, pin, archive, delete) and its icons. */
export function registerProjectMenu(ctx: ClientContext, t: Translate): void {
  // "…" menu for project rows, through dsh's shared context-menu service
  // (same popup as workspace/chat menus). Chat rows reuse dsh's 'session' menu.
  ctx.slots.inject('contextMenu.icon', function* () {
    for (const [key, Icon] of Object.entries({
      'deep-projects.open': OpenIcon, 'deep-projects.newChat': NewChatIcon, 'deep-projects.edit': EditIcon,
      'deep-projects.pin': PinOutlineIcon, 'deep-projects.unpin': PinFillIcon, 'deep-projects.delete': TrashIcon,
      'deep-projects.archive': ArchiveIcon, 'deep-projects.unarchive': UnarchiveIcon, 'deep-projects.check': CheckIcon,
    })) yield ctx.slots.register({ name: 'contextMenu.icon', key } as any, Icon as any)
  } as any)
  ctx.effect(() => (ctx as any).contextMenus.register({
    id: 'deep-projects.actions', target: 'dsh-project', order: 100,
    resolve: (p: { slug: string; name: string; path?: string; starred: boolean; archived: boolean }) => [
      { id: 'open', label: t('menu.open'), icon: { key: 'deep-projects.open' }, run: () => showProject(p.slug) },
      { id: 'newChat', label: t('detail.newChat'), icon: { key: 'deep-projects.newChat' }, disabled: !p.path,
        run: () => { if (p.path) void startProjectChat(p.path) } },
      { id: 'edit', label: t('menu.edit'), icon: { key: 'deep-projects.edit' }, separatorBefore: true,
        run: () => { pendingRequests.edit = p.slug; showProject(p.slug); notifyProjectsChanged() } },
      ...(sharingEnabled ? [{ id: 'share', label: t('share.action'), icon: { key: 'deep-projects.open' },
        run: () => { pendingRequests.share = p.slug; showProject(p.slug); notifyProjectsChanged() } }] : []),
      ...(p.archived ? [] : [{ id: 'pin', label: p.starred ? t('row.unpin') : t('row.pin'), icon: { key: p.starred ? 'deep-projects.unpin' : 'deep-projects.pin' },
        run: async () => { await postJson('star?slug=' + encodeURIComponent(p.slug), { starred: !p.starred }); notifyProjectsChanged() } }]),
      { id: 'archive', label: p.archived ? t('menu.unarchive') : t('menu.archive'), icon: { key: p.archived ? 'deep-projects.unarchive' : 'deep-projects.archive' },
        run: async () => { await postJson('archive?slug=' + encodeURIComponent(p.slug), { archived: !p.archived }); notifyProjectsChanged() } },
      { id: 'delete', label: t('detail.delete'), icon: { key: 'deep-projects.delete' }, danger: true, separatorBefore: true,
        run: async () => {
          if (!await confirmDelete(p.name)) return
          await postJson('delete?force=1&slug=' + encodeURIComponent(p.slug))
          if (getSelectedSlug() === p.slug) selectProject(null)
          notifyProjectsChanged()
        } },
    ],
  }), 'deep-projects: project menu')
}
