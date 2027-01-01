import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { postJson } from '../api/hostApi.js'
import { cwdOf } from '../sessions/sessionRows.js'
import { assignments } from '../state/chatAssignments.js'
import { moveTargets } from '../state/moveTargets.js'
import { notifyProjectsChanged } from '../state/projectsChanged.js'
import type { SessionRow, Translate } from '../types.js'

/** "Move to project" on dsh's own chat menu. */
export function registerMoveChatMenu(ctx: ClientContext, t: Translate): void {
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
}
