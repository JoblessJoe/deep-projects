import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { registerUpdateNotice } from 'dsh-update-kit'
import { en, zh } from '../locales.js'
import { keepViewAcrossReloads } from './keepViewAcrossReloads.js'
import { registerHeroPicker } from './registerHeroPicker.js'
import { registerMoveChatMenu } from './registerMoveChatMenu.js'
import { registerProjectMenu } from './registerProjectMenu.js'
import { registerProjectSurfaces } from './registerProjectSurfaces.js'
import { registerSidebar } from './registerSidebar.js'
import { registerSubmenuFit } from './registerSubmenuFit.js'
import { syncChatAssignments } from './syncChatAssignments.js'
import { syncMoveTargets } from './syncMoveTargets.js'
import { setAppContext } from '../state/appContext.js'
import { ensureStyles } from '../styles.js'

// dsh's hot reload swallows apply errors; log them so a half-applied plugin is visible.
export function apply(ctx: ClientContext): void {
  try { applyInner(ctx) } catch (e) { console.error('deep-projects: apply failed', e); throw e }
}

function applyInner(ctx: ClientContext): void {
  setAppContext(ctx)
  ensureStyles()
  const t = ctx.locale.bind('projects')

  // Return the disposer: without it a hot reload re-registers, dsh throws
  // "already has locale" and the plugin dies half-applied.
  ctx.effect(() => ctx.locale.register('projects', { en, zh }), 'deep-projects: locales')

  ctx.effect(() => registerUpdateNotice(ctx, 'deep-projects'), 'deep-projects: update notice')
  registerProjectMenu(ctx, t)
  registerHeroPicker(ctx)
  registerMoveChatMenu(ctx, t)
  registerSubmenuFit(ctx)
  syncMoveTargets(ctx)
  syncChatAssignments(ctx)
  registerSidebar(ctx, t)
  registerProjectSurfaces(ctx, t)
  keepViewAcrossReloads(ctx)
}
