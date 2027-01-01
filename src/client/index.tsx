// deep-projects client: Claude-Desktop-style Projects.
//
// Main panel = Claude-Desktop-style pages:
//   grid    — 2-column tiles (Your projects / Archived), search, sort, New project.
//   project — breadcrumb, composer that starts a chat right away, Recent chats,
//             side rows (goal, instructions, knowledge, memory) opening modals.
//
// Sidebar: a pinnable "Projects" launcher (the shell's built-in panel pin
// system controls show/unpin) + a pinned-projects group in the sidebar column.
//
// Styling: one scoped <style> block (classes prefixed `dshpx-`) using the host
// design tokens (--dsw-alias-*), so hover/focus states and media queries work.
// No assets ship with the bundle.
//
// Layout: plugin/ (apply + wiring) · state/ (shared stores) · api/ · pages/ ·
// dialogs/ · project/ · sidebar/ · hero/ (new-chat picker) · composer/ · uploads/.

import './plugin/localeTypes.js'

export { PANEL_ID } from './plugin/pluginConstants.js'
export { apply } from './plugin/applyPlugin.js'
export const inject = ['slots', 'locale', 'layout', 'sessions', 'sidebarRight', 'sidebarRightTabs', 'contextMenus', 'remote', 'remote:pluginManager']
