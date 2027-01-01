import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import { IconEditOutlineRegular as EditIcon, IconArchiveOutlineRegular as ArchiveIcon, IconUnarchiveOutlineRegular as UnarchiveIcon, IconFolderOpenRegular as OpenIcon, IconCheckOutlineRegular as CheckIcon, IconPinFillRegular as PinFillIcon, IconPinOutlineRegular as PinOutlineIcon, IconNewChatOutlineRegular as NewChatIcon, IconTrashOutlineRegular as TrashIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { en, zh } from '../locales.js'
import { getJson, postJson } from '../api/hostApi.js'
import { ProjectsPanelIcon } from '../components/ProjectsPanelIcon.js'
import { confirmDelete } from '../components/confirmDelete.js'
import { HeroPickerChip } from '../hero/HeroPickerChip.js'
import { wrapComposerBar } from '../hero/wrapComposerBar.js'
import { wrapStockSlot } from '../hero/wrapStockSlot.js'
import { wrapWorkspacePicker } from '../hero/wrapWorkspacePicker.js'
import { showProject } from '../menus/contextMenus.js'
import { PinnedProjectPanel } from '../pages/PinnedProjectPanel.js'
import { ProjectsPanel } from '../pages/ProjectsPanel.js'
import { PANEL_ID, TAB_ID } from './pluginConstants.js'
import { ProjectHeaderButton } from '../project/ProjectHeaderButton.js'
import { ProjectInfoBody } from '../project/ProjectInfoBody.js'
import { startProjectChat } from '../sessions/chatActions.js'
import { cwdOf } from '../sessions/sessionRows.js'
import { mountSidebarSeat, seatMounted } from '../sidebar/mountSidebarSeat.js'
import { appCtx, setAppContext } from '../state/appContext.js'
import { assignments, setAssignments } from '../state/chatAssignments.js'
import { moveTargets, setMoveTargets } from '../state/moveTargets.js'
import { pendingRequests } from '../state/pendingRequests.js'
import { notifyProjectsChanged, projectsChangedListeners } from '../state/projectsChanged.js'
import { getSelectedSlug, selectProject, subscribeSelection } from '../state/selection.js'
import { sharingEnabled } from '../state/sharing.js'
import { ensureStyles } from '../styles.js'
import type { ProjectRow, SessionRow } from '../types.js'
import { mountUploadDock } from '../uploads/mountUploadDock.js'

// dsh's hot reload swallows apply errors; log them so a half-applied plugin is visible.
export function apply(ctx: ClientContext): void {
  try { applyInner(ctx) } catch (e) { console.error('deep-projects: apply failed', e); throw e }
}

export function applyInner(ctx: ClientContext): void {
  setAppContext(ctx)
  ensureStyles()
  const t = ctx.locale.bind('projects')

  // Return the disposer: without it a hot reload re-registers, dsh throws
  // "already has locale" and the plugin dies half-applied.
  ctx.effect(() => ctx.locale.register('projects', { en, zh }), 'deep-projects: locales')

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

  ctx.effect(() => {
    ctx.slots.inject('conversation.hero.options', () =>
      ctx.slots.register({ name: 'conversation.hero.options', id: 'deep-projects.picker', locale: 'projects' } as any, HeroPickerChip as any),
    )
  }, 'deep-projects: hero picker chip')
  ctx.effect(() => wrapStockSlot(ctx, 'conversation.hero.workspace', wrapWorkspacePicker), 'deep-projects: hero picker menu')
  ctx.effect(() => wrapStockSlot(ctx, 'conversation.composer.bar', wrapComposerBar), 'deep-projects: project chat input')

  // "Move to project" on dsh's own chat "…" menu. dsh changes the chat's
  // working directory; the chat keeps its history and stays in its workspace list.
  ctx.effect(() => (ctx as any).contextMenus.register({
    id: 'deep-projects.move', target: 'session', order: 450,
    observe: () => [(ctx as any).sessions.list],
    resolve: ({ sessionId }: { sessionId: string }) => {
      const row = (ctx as any).sessions.list.getSnapshot().byId[sessionId] as SessionRow | undefined
      const cwd = cwdOf(row) ?? ''
      const rows = moveTargets.filter(p => p.path && !p.archived)
      // Explicit move record first, then the cwd prefix match.
      const a = assignments.get(sessionId)
      const current = a !== undefined
        ? rows.find(p => p.slug === a)
        : rows.find(p => !!cwd && (cwd === p.path || cwd.startsWith(p.path + '/')))
      const move = (slug: string | null) => async () => {
        const sessions = (ctx as any).sessions
        const r = await sessions.using(sessionId, { source: 'controllerOperation' }, () => postJson('move', { sessionId, slug }))
        if (!r?.ok) throw new Error(r?.error ?? 'move failed')
        await sessions.refreshProjections(sessionId).catch(() => {})
        notifyProjectsChanged()
      }
      return [
        { id: 'move', label: t('menu.moveTo'), icon: { key: 'deep-projects.open' }, disabled: rows.length === 0,
          children: rows.map(p => p === current
            ? { id: p.slug, label: p.name, icon: { key: 'deep-projects.check' }, run: () => {} }
            : { id: p.slug, label: p.name, run: move(p.slug), failureLabel: t('menu.moveFailed') }) },
        ...(current ? [{ id: 'remove', label: t('menu.removeFrom'), icon: { key: 'deep-projects.archive' }, run: move(null), failureLabel: t('menu.moveFailed') }] : []),
      ]
    },
  }), 'deep-projects: move chat menu')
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
  // Move targets for the chat "…" menu, kept fresh via the change bus. Wrapped
  // in an effect so hot reload removes the old listener (a bare
  // projectsChangedListeners.add would leak one fetch-per-reload forever).
  ctx.effect(() => {
    const loadTargets = (): void => {
      getJson('list').then((r) => { setMoveTargets(r?.ok ? (r.projects ?? []) : []) }).catch(() => {})
    }
    loadTargets()
    projectsChangedListeners.add(loadTargets)
    return () => { projectsChangedListeners.delete(loadTargets) }
  }, 'deep-projects: move targets')

  // Explicit chat→project assignments (the move route records them), so chat
  // matching never has to guess from cwd.
  ctx.effect(() => {
    const loadAssignments = (): void => {
      getJson('assignments')
        .then((r) => { if (r?.ok && Array.isArray(r.assignments)) setAssignments(r.assignments) })
        .catch(() => {})
    }
    loadAssignments()
    projectsChangedListeners.add(loadAssignments)
    return () => { projectsChangedListeners.delete(loadAssignments) }
  }, 'deep-projects: chat assignments')

  // W10: prune move records for chats deleted in dsh (no delete event exists
  // to hook). Only when we actually hold records, and at most once per
  // minute, so idle tabs never spam the host.
  ctx.effect(() => {
    let lastPrune = 0
    let inflight = false
    const maybePrune = (): void => {
      if (assignments.size === 0 || inflight) return
      const now = Date.now()
      if (now - lastPrune < 60_000) return
      lastPrune = now
      const rows = Object.keys((appCtx?.sessions.list.getSnapshot().byId ?? {}) as object)
      if (rows.length === 0) return // snapshot not ready yet — try on the next change
      inflight = true
      postJson('assignments-prune', { live: rows })
        .then((r) => { if (r?.ok) { lastPrune = Date.now(); loadAssignmentsOnce() } })
        .catch(() => {})
        .finally(() => { inflight = false })
    }
    const loadAssignmentsOnce = (): void => {
      getJson('assignments')
        .then((r) => { if (r?.ok && Array.isArray(r.assignments)) setAssignments(r.assignments) })
        .catch(() => {})
    }
    const off = ctx.sessions.list.subscribe(maybePrune)
    maybePrune()
    return off
  }, 'deep-projects: assignment prune')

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

  // Right-sidebar "Project" tab: a page type opened from the chat header. The
  // body resolves the project from the session's cwd and renders the shared
  // content (memories, instructions, knowledge) in the narrow tab column.
  ctx.effect(() => ctx.sidebarRightTabs.register({
    id: TAB_ID, kind: 'project', multiple: true, priority: 'extension',
    title: () => t('tab.project'),
  }), 'deep-projects: sidebar tab type')

  ctx.effect(() => {
    ctx.slots.inject('sidebar.right.pane.tab', () =>
      ctx.slots.register({ name: 'sidebar.right.pane.tab', key: TAB_ID, locale: 'projects' }, ProjectInfoBody),
    )
  }, 'deep-projects: sidebar tab body')

  ctx.effect(() => {
    ctx.slots.inject('sidebar.right.pane.tab.title', () =>
      ctx.slots.register({ name: 'sidebar.right.pane.tab.title', key: TAB_ID, locale: 'projects' }, () => t('tab.project')),
    )
  }, 'deep-projects: sidebar tab title')

  // Header utility: a folder glyph shown only when the session's cwd maps to a
  // project; clicking it opens the project's info tab in the right sidebar.
  ctx.effect(() => {
    ctx.slots.inject('conversation.session.header.utilities', () =>
      ctx.slots.register({ name: 'conversation.session.header.utilities', id: TAB_ID, order: 50, locale: 'projects' }, ProjectHeaderButton),
    )
  }, 'deep-projects: header button')

  ctx.effect(() => {
    ctx.slots.inject('main', () =>
      ctx.slots.register({ name: 'main', key: PANEL_ID, locale: 'projects' }, ProjectsPanel),
    )
  }, 'deep-projects: main')

  // Keep the open Projects view (panel + project) across hot reloads and tab
  // reloads. On teardown dsh drops our panel and falls back to the last chat;
  // the delayed clear is cancelled by the cleanup, so the stash survives that.
  ctx.effect(() => {
    const KEY = 'dshpx.view'
    const ours = (id: string | null): id is string => !!id && (id === PANEL_ID || id.startsWith(PANEL_ID + ':'))
    let timer: ReturnType<typeof setTimeout> | undefined
    let restoring = true
    const save = (): void => {
      if (restoring) return
      const panel = ctx.layout.panelInfo.getSnapshot().activePanelId
      clearTimeout(timer)
      try {
        if (ours(panel)) sessionStorage.setItem(KEY, JSON.stringify({ panel, slug: getSelectedSlug() }))
        else timer = setTimeout(() => { try { sessionStorage.removeItem(KEY) } catch {} }, 300)
      } catch {}
    }
    let saved: { panel: string; slug: string | null } | null = null
    try { saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') } catch {}
    let tries = 0
    const restore = (): void => {
      if (!saved) { restoring = false; return }
      try {
        ctx.layout.selectPanel(saved.panel as MainPanelId)
        selectProject(saved.slug)
        restoring = false
        save()
      } catch {
        // Pinned-project panels register a moment later; give up after ~5s.
        if (++tries < 50) timer = setTimeout(restore, 100); else restoring = false
      }
    }
    timer = setTimeout(restore, 0)
    const offPanel = ctx.layout.panelInfo.subscribe(save)
    const offSel = subscribeSelection(save)
    return () => { clearTimeout(timer); offPanel(); offSel() }
  }, 'deep-projects: keep view across reloads')
}
