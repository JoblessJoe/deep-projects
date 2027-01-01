import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { ProjectsPanel } from '../pages/ProjectsPanel.js'
import { PANEL_ID, TAB_ID } from './pluginConstants.js'
import { ProjectHeaderButton } from '../project/ProjectHeaderButton.js'
import { ProjectInfoBody } from '../project/ProjectInfoBody.js'
import type { Translate } from '../types.js'

/** Right-sidebar "Project" tab, chat-header button and the main Projects panel. */
export function registerProjectSurfaces(ctx: ClientContext, t: Translate): void {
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
}
