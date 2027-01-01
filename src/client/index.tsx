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

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useCallback } from 'react'
import type { ReactNode, CSSProperties, DragEvent } from 'react'
import { createRoot } from 'react-dom/client'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import {
  IconFolderCloseRegular as FolderClosedIcon,
  IconFolderOpenRegular as FolderOpenIcon,
  IconTriangleRightFillRegular as TriangleIcon,
  IconEllipsisOutlineRegular as MoreIcon,
  IconEditOutlineRegular as EditIcon,
  IconArchiveOutlineRegular as ArchiveIcon,
  IconUnarchiveOutlineRegular as UnarchiveIcon,
  IconFolderOpenRegular as OpenIcon,
  IconChevronsUpDownOutlineRegular as SortIcon,
  IconChevronLeftOutlineRegular as BackIcon,
  IconCheckOutlineRegular as CheckIcon,
  IconSendOutlineRegular as SendIcon,
  IconListPenOutlineRegular as InstructionsIcon,
  IconPaperclipOutlineRegular as PaperclipIcon,
  IconThinkOutlineRegular as MemoryIcon,
  IconPlusOutlineRegular as AddIcon,
  IconSearchOutlineRegular as SearchIcon,
  IconPinFillRegular as PinFillIcon,
  IconPinOutlineRegular as PinOutlineIcon,
  IconNewChatOutlineRegular as NewChatIcon,
  IconTrashOutlineRegular as TrashIcon,
  IconDeliverDocRegular as DocIcon,
  IconChevronDownOutlineRegular as ChevronIcon,
  IconGoalOutlineRegular as ProjectIcon,
  Menu,
  Modal,
  StateDot,
  Button,
  type MenuEntry,
} from '@deepseek-ai/dsh-client-ui-primitives'
// Type-only pulls (stripped by esbuild): augment cordis Context with the
// members we use (sessions, layout) + slot/locale types.
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import { en, zh } from '../locales'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    projects: keyof typeof en
  }
}

export const PANEL_ID = 'dsh-projects' as MainPanelId
const TAB_ID = 'dsh-projects'
export const inject = ['slots', 'locale', 'layout', 'sessions', 'sidebarRight', 'sidebarRightTabs', 'contextMenus']

// Single captured context, set once in apply(); the panel + icon read from it.
let appCtx: ClientContext | null = null
function setAppContext(ctx: ClientContext): void { appCtx = ctx }
type Translate = (k: keyof typeof en) => string

// ---------------------------------------------------------------------------
// Scoped stylesheet — injected once. Real host tokens so light/dark themes and
// hover states work; `dshpx-` prefix avoids collisions with the host.
// ---------------------------------------------------------------------------
const STYLE_ID = 'dshpx-styles'
const CSS = `
.dshpx-root {
  --dshpx-line: color-mix(in srgb, var(--dsw-alias-label-primary) 9%, transparent);
  --dshpx-fill: var(--dsw-alias-bg-skeleton);
  --dshpx-hover: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-skeleton));
  font-family: inherit; color: var(--dsw-alias-label-primary);
}
.dshpx-side, .dshpx-tabpane { --dshpx-line: color-mix(in srgb, var(--dsw-alias-label-primary) 9%, transparent);
  --dshpx-fill: var(--dsw-alias-bg-skeleton); --dshpx-hover: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-skeleton)); }
.dshpx-root svg, .dshpx-side svg, .dshpx-tabpane svg, .dshpx-header-btn svg { fill: currentColor; }
.dshpx-root button, .dshpx-tabpane button { font-family: inherit; }

.dshpx-search {
  display: flex; align-items: center; gap: 8px; padding: 7px 12px;
  background: var(--dshpx-fill); border: 1px solid transparent; border-radius: 10px;
  color: var(--dsw-alias-label-caption); transition: border-color 120ms ease;
}
.dshpx-search:focus-within { border-color: var(--dshpx-line); }
.dshpx-search input {
  flex: 1; min-width: 0; border: none; outline: none; background: transparent;
  font-size: 13px; color: var(--dsw-alias-label-primary); font-family: inherit;
}
.dshpx-search input::placeholder { color: var(--dsw-alias-label-caption); }

.dshpx-list { display: flex; flex-direction: column; gap: 1px; }
.dshpx-row {
  display: flex; align-items: center; gap: 8px; width: 100%; box-sizing: border-box;
  padding: 7px 8px; border: none; border-radius: 8px; background: transparent;
  cursor: pointer; font-size: 13.5px; color: var(--dsw-alias-label-primary); text-align: left;
  font-family: inherit; transition: background 120ms ease;
}
.dshpx-row:hover { background: var(--dshpx-hover); }
.dshpx-row-active, .dshpx-row-active:hover { background: var(--dshpx-fill); font-weight: 550; }
.dshpx-row-actions { display: inline-flex; flex: none; gap: 2px; opacity: 0; transition: opacity 100ms ease; }
.dshpx-row:hover .dshpx-row-actions, .dshpx-row:focus-within .dshpx-row-actions { opacity: 1; }
.dshpx-icon-btn {
  display: inline-flex; align-items: center; justify-content: center;
  border: none; background: transparent; cursor: pointer; padding: 5px; border-radius: 6px;
  color: var(--dsw-alias-label-caption); transition: background 120ms ease, color 120ms ease;
}
.dshpx-icon-btn:hover { background: var(--dshpx-hover); color: var(--dsw-alias-label-primary); }
.dshpx-icon-btn-danger:hover { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.dshpx-pin-on { color: var(--dsw-alias-label-primary); }
.dshpx-count {
  flex: none; min-width: 18px; padding: 1px 7px; border-radius: 999px; text-align: center;
  font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-caption); background: var(--dshpx-fill);
}
.dshpx-empty { font-size: 12.5px; padding: 4px 8px; color: var(--dsw-alias-label-caption); }
.dshpx-muted { margin: 0; color: var(--dsw-alias-label-caption); font-size: 13px; }
.dshpx-notice {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 14px;
  border-radius: 10px; font-size: 13px; color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
}

/* ---- right: detail ---- */
.dshpx-detail { flex: 1; min-width: 0; overflow-y: auto; padding: 32px 40px; display: flex; justify-content: center; }
.dshpx-detail-inner { display: flex; flex-direction: column; gap: 20px; max-width: 920px; width: 100%; }
.dshpx-placeholder {
  flex: 1; display: flex; flex-direction: column; gap: 8px;
  align-items: center; justify-content: center; padding: 48px 24px; text-align: center;
}
.dshpx-h1 { font-size: 26px; font-weight: 650; letter-spacing: -0.01em; margin: 0; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.dshpx-h2 { font-size: 14px; font-weight: 600; margin: 0; color: var(--dsw-alias-label-primary); display: flex; align-items: center; gap: 8px; }
.dshpx-desc { margin: 0; font-size: 14px; color: var(--dsw-alias-label-secondary); line-height: 1.5; }
.dshpx-path {
  align-self: flex-start; margin: 0; padding: 2px 8px; border-radius: 6px; font-size: 12px; word-break: break-all;
  color: var(--dsw-alias-label-caption); background: var(--dshpx-fill); font-family: var(--ds-font-family-code, ui-monospace, monospace);
}
.dshpx-head { display: flex; flex-direction: column; gap: 8px; padding-bottom: 4px; }
.dshpx-head-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.dshpx-head-actions { display: flex; align-items: center; gap: 6px; flex: none; }
.dshpx-grid { display: flex; flex-direction: column; gap: 20px; }
.dshpx-card {
  border: 1px solid var(--dshpx-line); border-radius: 14px; padding: 18px 20px;
  display: flex; flex-direction: column; gap: 12px; min-width: 0;
}
.dshpx-card-accent { background: var(--dshpx-fill); border-color: transparent; }
.dshpx-card-head { display: flex; flex-direction: column; gap: 4px; }
.dshpx-hint { margin: 0; font-size: 12.5px; color: var(--dsw-alias-label-caption); line-height: 1.5; }
.dshpx-row-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.dshpx-input-row { display: flex; gap: 8px; align-items: center; }
.dshpx-input {
  flex: 1; min-width: 0; box-sizing: border-box;
  background: var(--dsw-alias-bg-base); border: 1px solid var(--dshpx-line);
  border-radius: 10px; padding: 9px 12px; font-size: 13.5px; color: var(--dsw-alias-label-primary); font-family: inherit;
  outline: none; transition: border-color 120ms ease, box-shadow 120ms ease;
}
.dshpx-input:focus, .dshpx-textarea:focus {
  border-color: color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
}
.dshpx-input::placeholder, .dshpx-textarea::placeholder { color: var(--dsw-alias-label-caption); }
.dshpx-textarea {
  width: 100%; min-height: 200px; resize: vertical; box-sizing: border-box;
  background: var(--dsw-alias-bg-base); border: 1px solid var(--dshpx-line);
  border-radius: 10px; padding: 12px 14px; font-size: 13px; line-height: 1.6;
  color: var(--dsw-alias-label-primary); font-family: var(--ds-font-family-code, ui-monospace, monospace);
  outline: none; transition: border-color 120ms ease, box-shadow 120ms ease;
}
.dshpx-notes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; max-height: 420px; overflow-y: auto; }
.dshpx-note {
  font-size: 13px; color: var(--dsw-alias-label-secondary); line-height: 1.5; overflow-wrap: anywhere;
  padding: 3px 10px; border-radius: 6px;
}
.dshpx-note-h { margin: 10px 0 2px; padding: 0 10px; font-size: 12.5px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.dshpx-note-h:first-child { margin-top: 0; }
.dshpx-note-h1, .dshpx-note-h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--dsw-alias-label-caption); }
.dshpx-note-h4 { font-weight: 550; color: var(--dsw-alias-label-secondary); }
.dshpx-note-date { margin-left: 8px; font-size: 11px; color: var(--dsw-alias-label-caption); white-space: nowrap; }
.dshpx-note:hover { background: var(--dshpx-hover); }
.dshpx-files { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
.dshpx-file { display: flex; align-items: center; gap: 10px; padding: 6px 6px 6px 10px; border-radius: 8px; font-size: 13px; }
.dshpx-file:hover { background: var(--dshpx-hover); }
.dshpx-file > svg { flex: none; color: var(--dsw-alias-label-caption); }
.dshpx-file-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.dshpx-file-size { flex: none; font-size: 11.5px; color: var(--dsw-alias-label-caption); font-variant-numeric: tabular-nums; }
.dshpx-up { display: flex; flex-direction: column; gap: 4px; margin: 2px 0 6px; }
.dshpx-dock-pop .dshpx-up + .dshpx-up { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--dshpx-line); }
.dshpx-up-head { display: flex; flex-direction: column; gap: 1px; margin-bottom: 2px; }
.dshpx-up-head b { font-size: 12.5px; font-weight: 600; color: var(--dsw-alias-label-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-up-head span { font-size: 11px; color: var(--dsw-alias-label-caption); }
.dshpx-up-row { display: flex; align-items: center; gap: 8px; font-size: 12px; }
.dshpx-up-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.dshpx-up-pct { flex: none; width: 56px; text-align: right; font-size: 11.5px; color: var(--dsw-alias-label-caption); font-variant-numeric: tabular-nums; }
.dshpx-dock { position: fixed; right: 18px; bottom: 18px; z-index: 2147483000; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; font-size: 13px; }
.dshpx-dock-chip { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--dshpx-line); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
  box-shadow: 0 4px 18px rgba(0,0,0,.18); font: inherit; font-variant-numeric: tabular-nums; }
.dshpx-dock-chip:hover { background: var(--dshpx-hover); }
.dshpx-dock { transition: opacity 320ms ease, transform 320ms ease; }
.dshpx-dock-leave { opacity: 0; transform: translateY(8px); pointer-events: none; }
.dshpx-dock-ok { position: relative; color: var(--dsw-alias-state-success-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 14%, var(--dsw-alias-bg-base));
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, transparent);
  animation: dshpx-pop 420ms cubic-bezier(.2,.9,.3,1.3); }
.dshpx-dock-ok::after { content: ''; position: absolute; inset: -1px; border-radius: inherit; pointer-events: none;
  border: 2px solid var(--dsw-alias-state-success-primary); animation: dshpx-ring 1.1s ease-out 2; }
@keyframes dshpx-pop { 0% { transform: scale(.88); } 60% { transform: scale(1.07); } 100% { transform: scale(1); } }
@keyframes dshpx-ring { from { opacity: .8; transform: scale(1); } to { opacity: 0; transform: scale(1.25, 1.7); } }
.dshpx-bar-ok > i { background: var(--dsw-alias-state-success-primary); }
.dshpx-ok { color: var(--dsw-alias-state-success-primary); display: inline-flex; justify-content: center; }
@media (prefers-reduced-motion: reduce) { .dshpx-dock-ok, .dshpx-dock-ok::after { animation: none; } }
.dshpx-dock-bad { color: var(--dsw-alias-state-error-primary, #d33); }
.dshpx-dock-mini { width: 54px; height: 5px; border-radius: 3px; background: var(--dshpx-fill); overflow: hidden; }
.dshpx-dock-mini > i { display: block; height: 100%; background: currentColor; transition: width 200ms linear; }
.dshpx-dock-spin { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--dshpx-line); border-top-color: currentColor; animation: dshpx-spin 0.8s linear infinite; }
@keyframes dshpx-spin { to { transform: rotate(360deg); } }
.dshpx-dock-pop { width: 300px; max-width: calc(100vw - 36px); max-height: 50vh; overflow: auto; padding: 10px 12px; border-radius: 12px;
  border: 1px solid var(--dshpx-line); background: var(--dsw-alias-bg-base); box-shadow: 0 8px 30px rgba(0,0,0,.25); }
.dshpx-dock-proj { font-weight: 600; margin-bottom: 4px; color: var(--dsw-alias-label-primary); }
.dshpx-up-err .dshpx-up-pct { width: auto; max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-state-error-primary, #d33); }
.dshpx-bar { flex: none; width: 80px; height: 5px; border-radius: 3px; background: var(--dshpx-fill); overflow: hidden; }
.dshpx-bar > i { display: block; height: 100%; background: var(--dsw-alias-label-primary); transition: width 200ms linear; }
.dshpx-bar-all { width: auto; flex: 1; height: 8px; border-radius: 4px; }
.dshpx-bar-all > i { border-radius: 4px; background: linear-gradient(90deg, var(--dsw-alias-label-primary), var(--dsw-alias-label-caption)); }
.dshpx-up-big { flex: none; min-width: 36px; text-align: right; font-size: 13px; font-variant-numeric: tabular-nums; }
.dshpx-up-sub { font-size: 11.5px; color: var(--dsw-alias-label-caption); font-variant-numeric: tabular-nums; }
.dshpx-drop {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
  padding: 22px 16px; border: 1.5px dashed var(--dshpx-line); border-radius: 12px;
  font-size: 13px; color: var(--dsw-alias-label-caption); text-align: center; cursor: pointer;
  transition: border-color 120ms ease, background 120ms ease;
}
.dshpx-drop:hover { background: var(--dshpx-hover); }
.dshpx-card-drag { border-color: var(--dsw-alias-label-caption); background: var(--dshpx-fill); }
.dshpx-card-drag .dshpx-drop { border-color: var(--dsw-alias-label-caption); }

/* ---- buttons ---- */
.dshpx-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap;
  border-radius: 10px; padding: 8px 14px; font-size: 13px; font-weight: 550; line-height: 1.2;
  cursor: pointer; border: 1px solid transparent; font-family: inherit;
  transition: background 120ms ease, opacity 120ms ease, color 120ms ease;
}
.dshpx-btn:disabled { opacity: 0.4; cursor: default; }
.dshpx-btn-primary {
  background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-label-primary));
  color: var(--dsw-alias-label-primary-inverted, var(--dsw-alias-bg-base));
}
.dshpx-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-label-primary)); }
.dshpx-btn-ghost { background: transparent; color: var(--dsw-alias-label-secondary); border-color: var(--dshpx-line); }
.dshpx-btn-ghost:hover:not(:disabled) { background: var(--dshpx-hover); color: var(--dsw-alias-label-primary); }
.dshpx-btn-danger { background: transparent; color: var(--dsw-alias-state-error-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent); }
.dshpx-btn-danger:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.dshpx-btn-sm { padding: 6px 11px; font-size: 12.5px; border-radius: 8px; }
.dshpx-btns { display: flex; gap: 10px; align-items: center; justify-content: flex-end; flex-wrap: wrap; }

/* ---- create form ---- */
.dshpx-form { display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 12px; background: var(--dshpx-fill); }
.dshpx-label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: var(--dsw-alias-label-secondary); font-weight: 550; }

/* ---- status texts ---- */
.dshpx-ok { color: var(--dsw-alias-state-success-primary); font-size: 12.5px; }
.dshpx-err { color: var(--dsw-alias-state-error-primary); font-size: 12.5px; }

/* ---- leading slot (matches dsh workspace rows) ---- */
.dshpx-lead { position: relative; flex: none; width: 16px; height: 20px; display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-caption)); }
.dshpx-lead-folder { display: inline-flex; }
.dshpx-lead-arrow {
  display: none; position: absolute; inset: -2px -4px; align-items: center; justify-content: center;
  border: none; background: transparent; color: inherit; padding: 0; border-radius: 4px; cursor: pointer;
}
.dshpx-lead-arrow svg { transition: transform 150ms ease-in-out; }
.dshpx-lead-arrow .dshpx-arrow-open { transform: rotate(90deg); }
.dshpx-lead-arrow:hover { color: var(--dsw-alias-label-primary); }
@media (hover: hover) {
  .dshpx-row:hover .dshpx-lead-arrow, .dshpx-side-row:hover .dshpx-lead-arrow { display: inline-flex; }
  .dshpx-row:hover .dshpx-lead-folder, .dshpx-side-row:hover .dshpx-lead-folder { visibility: hidden; }
}
@media (hover: none) { .dshpx-lead-arrow { display: inline-flex; } .dshpx-lead-folder { visibility: hidden; } }

/* ---- sidebar group (own seat above the workspace list): mirrors dsh workspace rows ---- */
.dshpx-seat { flex: none; }
:is([class$="_collapsed"], [class*="_collapsed "]) .dshpx-seat { display: none; }
.dshpx-side { display: flex; flex-direction: column; margin: 4px 0 8px; }
.dshpx-side-row {
  display: flex; align-items: center; gap: var(--dsh-sidebar-label-gap, 10px); width: 100%; box-sizing: border-box;
  height: 34px; padding: 0 8px; padding-inline-start: calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 4px));
  border-inline: var(--dsh-sidebar-paint-inset, 4px) solid transparent; background-clip: padding-box;
  border-radius: var(--dsw-radius-md, 8px); background-color: transparent;
  color: var(--dsw-alias-label-primary); cursor: pointer; user-select: none; -webkit-user-select: none;
}
.dshpx-side-row:hover, .dshpx-side-row:focus-visible { background-color: var(--dsw-alias-interactive-bg-hover); outline: none; }
.dshpx-side-row-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-side-actions { display: inline-flex; flex: none; opacity: 0; }
.dshpx-side-row:hover .dshpx-side-actions, .dshpx-side-row:focus-within .dshpx-side-actions { opacity: 1; }
.dshpx-side-children { display: flex; flex-direction: column; }
.dshpx-side-child {
  display: block; width: 100%; box-sizing: border-box; height: 32px; line-height: 32px;
  padding: 0 8px; padding-inline-start: calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 4px) + 16px + var(--dsh-sidebar-label-gap, 10px));
  border: none; border-inline: var(--dsh-sidebar-paint-inset, 4px) solid transparent; background-clip: padding-box;
  border-radius: var(--dsw-radius-md, 8px); background-color: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; text-align: left; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.dshpx-side-child:hover { background-color: var(--dsw-alias-interactive-bg-hover); }
.dshpx-side .dshpx-empty { padding-inline-start: calc(var(--dsh-sidebar-row-padding, 12px) + 16px + var(--dsh-sidebar-label-gap, 10px)); }

.dshpx-side-child { display: flex; align-items: center; gap: 6px; }
.dshpx-dot { display: inline-flex; align-items: center; justify-content: center; width: 14px; flex: none; }
.dshpx-side-child-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-side-child .dshpx-side-actions { opacity: 0; }
.dshpx-side-child:hover .dshpx-side-actions, .dshpx-side-child:focus-within .dshpx-side-actions { opacity: 1; }
.dshpx-more { width: 24px; height: 24px; padding: 0; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-caption)); }
.dshpx-edit { gap: 10px; }
.dshpx-edit-name { font-size: 20px; font-weight: 650; padding: 8px 12px; }


.dshpx-goal {
  margin-top: 6px; padding: 12px 16px; border-radius: 12px; text-align: left; font: inherit;
  background: var(--dshpx-fill); border: 1px solid transparent; display: flex; flex-direction: column; gap: 4px;
}
.dshpx-goal p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--dsw-alias-label-primary); white-space: pre-wrap; }
.dshpx-goal-label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--dsw-alias-label-caption); }
.dshpx-goal-empty { cursor: pointer; background: transparent; border: 1.5px dashed var(--dshpx-line); }
.dshpx-goal-empty p { color: var(--dsw-alias-label-caption); }
.dshpx-goal-empty:hover { background: var(--dshpx-hover); }
.dshpx-goal-input { min-height: 90px; font-family: inherit; font-size: 13.5px; }

/* ---- right-sidebar tab body + header button ---- */
.dshpx-tabpane {
  width: 100%; height: 100%; min-height: 0; overflow-y: auto; box-sizing: border-box;
  padding: 16px; display: flex; flex-direction: column; gap: 14px;
}
.dshpx-tabpane .dshpx-detail-inner { max-width: none; gap: 14px; }
.dshpx-tabpane .dshpx-grid { gap: 14px; }
.dshpx-tabpane .dshpx-h1 { font-size: 20px; }
.dshpx-tabpane .dshpx-card { padding: 14px 16px; }
/* New-chat hero: our picker chip replaces dsh's workspace chip and takes its seat.
   Styles copy dsh's chip (HeroShell .workspace). */
[class$="_heroWorkspaceRow"]:has(.dshpx-hero-chip) > button[aria-haspopup="menu"]:not(.dshpx-hero-chip) { display: none; }
:has(> [data-slot="conversation.hero.options"] .dshpx-hero-chip) { order: -1; margin-left: 0 !important; }
.dshpx-hero-chip {
  display: inline-flex; align-items: center; gap: 4px; max-width: min(100%, 360px); min-height: 28px; padding: 0 8px;
  border: none; border-radius: var(--dsw-radius-sm); background: transparent; cursor: pointer;
  color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 20px; font-weight: 500;
}
.dshpx-hero-chip[aria-expanded="true"], .dshpx-hero-chip:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dshpx-hero-chip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-hero-chip svg { flex: none; fill: currentColor; }
.dshpx-hero-chip .dshpx-hero-chevron { color: var(--dsw-alias-label-caption); }
.dshpx-danger-btn { --dsw-alias-button-primary-fill: var(--dsw-alias-state-error-primary); --dsw-alias-button-primary-hover: var(--dsw-alias-state-error-primary); }
.dshpx-header-btn {
  display: inline-flex; align-items: center; justify-content: center;
  background: transparent; border: none; border-radius: 6px; padding: 4px; cursor: pointer;
  color: var(--dsw-alias-label-caption); transition: background 120ms ease, color 120ms ease;
}
.dshpx-header-btn:hover { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-skeleton)); color: var(--dsw-alias-label-primary); }


/* ---- projects page (grid + project page) ---- */
.dshpx-page { height: 100%; overflow-y: auto; display: flex; flex-direction: column; }
.dshpx-page-inner { width: 100%; max-width: 1080px; margin: 0 auto; box-sizing: border-box; padding: 32px 40px 48px; display: flex; flex-direction: column; gap: 16px; }
.dshpx-page-title { margin: 0; font-size: 28px; font-weight: 600; letter-spacing: -0.01em; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.dshpx-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.dshpx-toolbar-end { display: flex; align-items: center; gap: 6px; }
.dshpx-toolbar-end .dshpx-search { padding: 5px 10px; }
.dshpx-tabs { display: flex; gap: 4px; }
.dshpx-tab { border: none; background: transparent; padding: 6px 12px; border-radius: 8px; cursor: pointer; font-size: 13.5px; color: var(--dsw-alias-label-secondary); }
.dshpx-tab:hover { background: var(--dshpx-hover); color: var(--dsw-alias-label-primary); }
.dshpx-tab[aria-selected="true"] { background: var(--dshpx-fill); color: var(--dsw-alias-label-primary); }
.dshpx-icon-btn[aria-pressed="true"] { color: var(--dsw-alias-label-primary); }
.dshpx-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.dshpx-tile {
  display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 12px; cursor: pointer;
  background: var(--dshpx-fill); border: 1px solid transparent; transition: border-color 120ms ease, background 120ms ease;
}
.dshpx-tile:hover, .dshpx-tile:focus-visible { border-color: var(--dshpx-line); background: var(--dshpx-hover); outline: none; }
.dshpx-tile-icon { flex: none; width: 36px; height: 36px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-base); }
.dshpx-tile-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dshpx-tile-name { font-size: 14.5px; color: var(--dsw-alias-label-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-badge { flex: none; font-size: 11px; padding: 2px 8px; border-radius: 999px; background: var(--dshpx-fill); color: var(--dsw-alias-label-secondary); }
.dshpx-tile-date { font-size: 12.5px; color: var(--dsw-alias-label-caption); }
.dshpx-tile-pin { flex: none; color: var(--dsw-alias-label-primary); }
.dshpx-tile-more { flex: none; display: none; }
.dshpx-tile:hover .dshpx-tile-more, .dshpx-tile:focus-within .dshpx-tile-more { display: inline-flex; }
.dshpx-crumbs { flex: none; display: flex; align-items: center; gap: 4px; padding: 10px 16px; border-bottom: 1px solid var(--dshpx-line); }
.dshpx-crumb { display: inline-flex; align-items: center; gap: 4px; border: none; background: transparent; padding: 4px 8px; border-radius: 6px; cursor: pointer; font-size: 14px; color: var(--dsw-alias-label-secondary); max-width: 50vw; }
.dshpx-crumb:hover { background: var(--dshpx-hover); color: var(--dsw-alias-label-primary); }
.dshpx-crumb-cur { color: var(--dsw-alias-label-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-crumb-sep { color: var(--dsw-alias-label-caption); }
.dshpx-crumbs-end { margin-left: auto; display: flex; gap: 4px; }
.dshpx-proj { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 48px; align-items: start; }
.dshpx-proj-main { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.dshpx-composer { margin-top: 8px; border: 1px solid var(--dshpx-line); border-radius: 16px; background: var(--dshpx-fill); padding: 12px 14px 8px; display: flex; flex-direction: column; gap: 4px; }
.dshpx-composer:focus-within { border-color: color-mix(in srgb, var(--dsw-alias-label-primary) 25%, transparent); }
.dshpx-composer textarea { border: none; outline: none; resize: none; background: transparent; font: inherit; font-size: 14.5px; line-height: 1.5; color: var(--dsw-alias-label-primary); min-height: 44px; }
.dshpx-composer textarea::placeholder { color: var(--dsw-alias-label-caption); }
.dshpx-composer-foot { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.dshpx-send { width: 32px; height: 32px; border-radius: 999px; border: none; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
  background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-label-primary)); color: var(--dsw-alias-label-primary-inverted, var(--dsw-alias-bg-base)); }
.dshpx-send:disabled { opacity: 0.35; cursor: default; }
.dshpx-recent-h { margin: 24px 0 0; font-size: 13px; font-weight: 500; color: var(--dsw-alias-label-caption); }
.dshpx-recent { display: flex; flex-direction: column; }
.dshpx-recent-row { display: flex; align-items: center; gap: 12px; height: 48px; box-sizing: border-box; padding: 0 10px; border-radius: 10px; cursor: pointer; font-size: 14px; position: relative; }
.dshpx-recent-row + .dshpx-recent-row::before { content: ''; position: absolute; top: 0; left: 10px; right: 10px; border-top: 1px solid var(--dshpx-line); }
.dshpx-recent-row:hover, .dshpx-recent-row:focus-visible { background: var(--dshpx-hover); outline: none; }
.dshpx-recent-row:hover::before, .dshpx-recent-row:hover + .dshpx-recent-row::before { border-color: transparent; }
.dshpx-recent-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.dshpx-recent-date { flex: none; font-size: 13px; color: var(--dsw-alias-label-caption); }
.dshpx-recent-more { flex: none; display: none; }
.dshpx-recent-row:hover .dshpx-recent-more, .dshpx-recent-row:focus-within .dshpx-recent-more { display: inline-flex; }
.dshpx-recent-row:hover .dshpx-recent-date, .dshpx-recent-row:focus-within .dshpx-recent-date { display: none; }
.dshpx-proj-side { display: flex; flex-direction: column; padding-top: 64px; }
.dshpx-side-item { display: flex; align-items: center; gap: 12px; height: 48px; box-sizing: border-box; padding: 0 10px; border: none; border-radius: 10px; background: transparent; cursor: pointer; text-align: left; font-size: 14px; color: var(--dsw-alias-label-primary); }
.dshpx-side-item:hover { background: var(--dshpx-hover); }
.dshpx-side-item-icon { flex: none; display: inline-flex; color: var(--dsw-alias-label-secondary); }
.dshpx-side-item-label { flex: none; }
.dshpx-side-item-meta { flex: 1; font-size: 12px; color: var(--dsw-alias-label-caption); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-side-item-action { margin-left: auto; flex: none; font-size: 13.5px; color: var(--dsw-alias-label-secondary); }
.dshpx-side-goal { margin: 14px 4px 0; font-size: 13px; line-height: 1.5; color: var(--dsw-alias-label-secondary); white-space: pre-wrap; }
.dshpx-proj-side .dshpx-path { margin: 10px 4px 0; }
/* Safe triangle: dsh closes a submenu as soon as the pointer leaves its row,
   and the submenu grows upward, so a diagonal move crossed the rows above.
   This invisible triangle sits above the row, from the pointer's spot on the
   row's top edge up to the submenu's full height (sizes + pointer x set by the submenu-fit effect). */
[class*="_itemWrap"]:has(> [class*="_submenu"])::after {
  content: ''; position: absolute; left: var(--dshpx-tri-x, 50%); right: -12px; bottom: 100%;
  height: calc(var(--dshpx-tri-h, 0px) - var(--dshpx-row-h, 0px));
  clip-path: polygon(0 100%, 100% 0, 100% 100%);
}
/* Row-level bridge across the gap (dsh's own bridge is clipped by our scroll cap).
   Neither piece covers the row, so its hover highlight still works. */
[class*="_itemWrap"]:has(> [class*="_submenu"])::before {
  content: ''; position: absolute; top: 0; bottom: 0; left: 100%; width: 12px;
}
.dshpx-back { margin-right: 4px; }
.dshpx-modal { width: min(640px, 92vw); max-width: none; }
.dshpx-modal .dshpx-card { border: none; padding: 0; }
.dshpx-modal .dshpx-card > .dshpx-card-head > .dshpx-h2, .dshpx-modal .dshpx-row-head > .dshpx-h2 { display: none; }

/* ---- mobile: single pane (JS decides which pane; CSS keeps it full-bleed) ---- */
@media (max-width: 820px) {
  .dshpx-tiles { grid-template-columns: minmax(0, 1fr); }
  .dshpx-proj { grid-template-columns: minmax(0, 1fr); gap: 24px; }
  .dshpx-proj-side { padding-top: 0; }
  .dshpx-page-inner { padding: 20px 16px 32px; }
  .dshpx-detail { padding: 16px; }
  .dshpx-h1 { font-size: 22px; }
}
`

function ensureStyles(): void {
  if (typeof document === 'undefined') return
  if (!document.getElementById(STYLE_ID)) {
    const el = document.createElement('style')
    el.id = STYLE_ID
    el.textContent = CSS
    document.head.appendChild(el)
  }
}

// ---------------------------------------------------------------------------
// Shared selection store — lets the panel remember which project is open.
// ---------------------------------------------------------------------------
let selectedSlug: string | null = null
const selectionListeners = new Set<() => void>()
function selectProject(slug: string | null): void {
  if (selectedSlug === slug) return
  selectedSlug = slug
  for (const l of selectionListeners) l()
}
/** Slug (or `owner:slug` ref) of the open project; null on the tiles page. */
function getSelectedSlug(): string | null { return selectedSlug }
function subscribeSelection(cb: () => void): () => void {
  selectionListeners.add(cb)
  return () => { selectionListeners.delete(cb) }
}
function useSelection(): string | null {
  return useSyncExternalStore(subscribeSelection, () => selectedSlug, () => selectedSlug)
}

// ---------------------------------------------------------------------------
// Data shapes (mirror the host routes' JSON)
// ---------------------------------------------------------------------------
interface KnowledgeFile { name: string; size: number; mtime: number; dir?: boolean }
interface ProjectRow {
  slug: string
  name: string
  description?: string
  starred?: boolean
  archived?: boolean
  createdAt: string
  path?: string
  fileCount?: number
}
/** Read-only project another user shared with me (`ref` = owner:slug). */
interface SharedRow { ref: string; owner: string; slug: string; name: string; description?: string }
// Set from every /list response. `sharing` is absent unless the server runs with DSH_PROJECTS_SHARING=1,
// so with sharing off none of the share UI renders.
let sharingEnabled = false
function setSharingEnabled(on: boolean): void { sharingEnabled = on }
const isRef = (s: string | null): s is string => !!s && s.includes(':')
// Same rule as USER_NAME_RE in src/scope.ts.
const USER_NAME_RE = /^[A-Za-z0-9_@-][A-Za-z0-9_.@-]{0,63}$/
interface ProjectDetail extends ProjectRow {
  goal?: string
  instructions: string
  knowledge: KnowledgeFile[]
}
/** dsh client SessionSummary (sessions.list byId rows). */
interface SessionRow {
  id: string
  title?: string
  blank?: boolean
  origin?: 'subagent'
  updatedAt: number
  cwd?: string
  projectionValues?: { workingDirectory?: string | null } | null
}

/** A chat's current folder: dsh's working directory once moved, else where it started. */
function cwdOf(row: SessionRow | undefined): string | undefined {
  return row?.projectionValues?.workingDirectory ?? row?.cwd
}

/** Explicit chat→project moves recorded by the host (never guessed from cwd).
 *  A session present here belongs to `slug` (null = moved out), regardless of
 *  its folder; sessions without a record fall back to a cwd prefix match. */
let assignments: ReadonlyMap<string, string | null> = new Map()
const assignmentListeners = new Set<() => void>()
function setAssignments(list: Array<{ sessionId: string; slug: string | null }>): void {
  const m = new Map<string, string | null>()
  for (const a of list) m.set(a.sessionId, a.slug) // later record wins
  assignments = m
  for (const l of assignmentListeners) l()
}
function useAssignments(): ReadonlyMap<string, string | null> {
  return useSyncExternalStore(
    (cb) => { assignmentListeners.add(cb); return () => { assignmentListeners.delete(cb) } },
    () => assignments,
  )
}

// ---------------------------------------------------------------------------
// API helpers — slugs/names in query, JSON body where the host expects one
// ---------------------------------------------------------------------------
const apiUrl = (p: string) => '/api/deep-projects/' + p

async function getJson(path: string): Promise<any> {
  const res = await fetch(apiUrl(path), { headers: { accept: 'application/json' } })
  const d = await res.json()
  if (path === 'list') setSharingEnabled(d?.sharing === true)
  return d
}
async function postJson(path: string, body?: unknown): Promise<any> {
  const res = await fetch(apiUrl(path), {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return res.json()
}
// Raw binary upload: the File's bytes go straight in the body.
async function postRaw(path: string, bytes: Blob): Promise<any> {
  const res = await fetch(apiUrl(path), { method: 'POST', body: bytes })
  return res.json()
}

/** Stable empty snapshot so the sidebar group's session hook can run before
 * the app context is ready. */
const EMPTY_SESSIONS = { byId: {}, all: [] } as const

function sessionTitle(row: SessionRow, t: Translate): string {
  return row.title?.trim() || t('session.none.title')
}

/** True if cwd is inside the project folder (exact path prefix only — no
 *  basename guessing: a moved/renamed folder is tracked by the explicit
 *  assignment record instead, see `assignments`). */
function cwdInProject(p: ProjectRow, cwd: string | undefined): boolean {
  if (!cwd || !p.path) return false
  return cwd === p.path || cwd.startsWith(p.path + '/')
}

/** Does this chat belong to the project: the explicit move record wins, else
 *  the chat's current folder must sit inside the project folder. */
function chatInProject(p: ProjectRow, row: SessionRow): boolean {
  const a = assignments.get(row.id)
  if (a !== undefined) return a === p.slug
  return cwdInProject(p, cwdOf(row))
}

/** Real chats (not empty drafts or subagents) that belong to the project. */
function sessionsFor(project: ProjectRow | null, all: SessionRow[]): SessionRow[] {
  if (!project) return []
  return all
    .filter(r => !r.blank && r.origin !== 'subagent')
    .filter(r => chatInProject(project, r))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

/** Create a new chat whose cwd is the project folder and open it. */
async function startProjectChat(cwd: string): Promise<void> {
  const ctx = appCtx
  if (!ctx) return
  try {
    const sessions = ctx.get('sessions') as unknown as { create(opts?: { cwd?: string }): Promise<string> }
    const id = await sessions.create({ cwd })
    const ws = ctx.get('uiWorkspace') as unknown as { openSession(target: string): void }
    ws.openSession(id)
  } catch (e) {
    console.error('deep-projects: could not start project chat', e)
  }
}

type ChatStatus = { running?: boolean; pendingInteraction?: { kind?: string }; completionUnread?: boolean }
const NO_STATUS: ReadonlyMap<string, ChatStatus> = new Map()
// Stable store handles: inline subscribe/getSnapshot closures would be new
// identities every render, and useSyncExternalStore resubscribes on every
// change — ChatStatusDot renders once per chat row, so keep these module-level.
const sessionStatusStore = {
  subscribe(cb: () => void): () => void {
    const src = (appCtx?.get('uiSession') as any)?.sessionStatus
    return src?.subscribe(cb) ?? (() => {})
  },
  getSnapshot(): ReadonlyMap<string, ChatStatus> {
    return (appCtx?.get('uiSession') as any)?.sessionStatus?.getSnapshot() ?? NO_STATUS
  },
}
const sessionListStore = {
  subscribe(cb: () => void): () => void {
    return appCtx?.sessions.list?.subscribe(cb) ?? (() => {})
  },
  getSnapshot(): any {
    return appCtx?.sessions.list?.getSnapshot() ?? EMPTY_SESSIONS
  },
}
/** dsh's sidebar status dot for a chat: orange = waits for you, spinner = running
 * (itself or a subagent), green = finished unread. Nothing when idle, like dsh. */
function ChatStatusDot({ sessionId }: { sessionId: string }): ReactNode {
  const statuses = useSyncExternalStore(sessionStatusStore.subscribe, sessionStatusStore.getSnapshot)
  const list = useSyncExternalStore(sessionListStore.subscribe, sessionListStore.getSnapshot) as any
  const runs = (id: string) => (statuses.get(id)?.running ?? list.byId[id]?.running) === true
  const s = statuses.get(sessionId)
  const pending = ['approval', 'plan-review', 'question'].includes(s?.pendingInteraction?.kind ?? '')
  const subRunning = (list.projectionsBySession?.[sessionId]?.values?.subagentCatalog ?? []).some((c: { id: string }) => runs(c.id))
  const state = pending ? 'warning' : runs(sessionId) || subRunning ? 'ongoing' : s?.completionUnread ? 'done' : null
  return state ? <span className="dshpx-dot"><StateDot state={state} /></span> : null
}

// ---------------------------------------------------------------------------
// Panel icon (sidebar entry glyph)
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Change bus: any view that mutates a project calls notifyProjectsChanged(); every
// list/detail view reloads. pendingRequests (below) carries one-shot asks such as
// "open the inline editor" (set from the "…" menu).
// ---------------------------------------------------------------------------
const projectsChangedListeners = new Set<() => void>()
function notifyProjectsChanged(): void { for (const fn of projectsChangedListeners) fn() }
function useOnProjectsChanged(fn: () => void): void {
  useEffect(() => { projectsChangedListeners.add(fn); return () => { projectsChangedListeners.delete(fn) } }, [fn])
}
/** One-shot asks between views, consumed by the view that handles them:
 *  `edit`/`share` = slug whose dialog should open, `create` = tiles page opens its create form
 *  (set by the new-chat picker's "New project"). */
const pendingRequests = { edit: null as string | null, share: null as string | null, create: false }
let moveTargets: ProjectRow[] = []
function setMoveTargets(rows: ProjectRow[]): void { moveTargets = rows }

type Point = { x: number; y: number }
type Menus = { open(target: unknown, point: Point): void; close(): void; active: { getSnapshot(): any } }
const contextMenuService = (): Menus => (appCtx as any).contextMenus as Menus
function pointOf(e: { currentTarget: Element }): Point {
  const r = e.currentTarget.getBoundingClientRect()
  return { x: r.left, y: r.bottom }
}
function toggleMenu(kind: string, value: Record<string, unknown>, match: (v: any) => boolean, point: Point): void {
  const active = contextMenuService().active.getSnapshot()
  if (active?.kind === kind && match(active.value)) contextMenuService().close()
  else contextMenuService().open({ kind, value }, point)
}
/** dsh's own chat menu (rename, pin, archive, fork, …) for a session row. */
function openChatMenu(e: { currentTarget: Element; stopPropagation(): void }, sessionId: string, displayTitle: string): void {
  e.stopPropagation()
  toggleMenu('session', { sessionId, displayTitle }, v => v.sessionId === sessionId, pointOf(e))
}
/** The project menu registered in apply() (open, new chat, edit, pin, delete). */
function openProjectMenu(e: { currentTarget: Element; stopPropagation(): void }, p: ProjectRow): void {
  e.stopPropagation()
  toggleMenu('dsh-project', { slug: p.slug, name: p.name, path: p.path, starred: !!p.starred, archived: !!p.archived }, v => v.slug === p.slug, pointOf(e))
}
function showProject(slug: string): void {
  selectProject(slug)
  appCtx!.layout.selectPanel(PANEL_ID)
}
function MoreButton({ label, onClick }: { label: string; onClick: (e: any) => void }): ReactNode {
  return <button type="button" className="dshpx-icon-btn dshpx-more" title={label} aria-label={label} aria-haspopup="menu" onClick={onClick} onKeyDown={(e) => e.stopPropagation()}><MoreIcon size={16} /></button>
}

/** Leading slot like dsh's workspace rows: closed/open folder, swaps to the
 *  expand arrow on row hover. Only the arrow toggles; the row click opens. */
function LeadSlot({ open, onToggle, label }: { open: boolean; onToggle: () => void; label: string }): ReactNode {
  return (
    <span className="dshpx-lead">
      <span className="dshpx-lead-folder" aria-hidden="true"><ProjectIcon size={16} /></span>
      <button
        type="button" className="dshpx-lead-arrow" aria-label={label} aria-expanded={open}
        onClick={(e) => { e.stopPropagation(); onToggle() }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <TriangleIcon size={12} className={open ? 'dshpx-arrow-open' : undefined} />
      </button>
    </span>
  )
}

function ProjectsPanelIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return <ProjectIcon size={size} className="dshpx-nav-icon" />
}

// ---------------------------------------------------------------------------
// Panel: 2 panes desktop, single pane narrow (tree ⇄ detail with back button)
// ---------------------------------------------------------------------------
// dsh has no plugin seat between the panel rows and the workspace list, so the
// plugin mounts its own React root right above dsh's workspace region.
// ponytail: keyed to dsh's CSS-module class names (regionArea, collapsed). If a
// dsh update renames them, the seat never mounts and pinned projects fall back
// to plain panel rows — say so loudly instead of degrading silently.
let seatMounted = false
function setSeatMounted(mounted: boolean): void { seatMounted = mounted }
function mountSidebarSeat(): () => void {
  const host = document.createElement('div')
  host.className = 'dshpx-seat'
  const root = createRoot(host)
  root.render(<ProjectsSidebarGroup />)
  const started = Date.now()
  let warned = false
  const place = (): void => {
    const region = document.querySelector('[class$="_regionArea"], [class*="_regionArea "]')
    if (!region || host.nextElementSibling === region) {
      if (!region && !warned && Date.now() - started > 10_000) {
        warned = true
        console.warn('deep-projects: sidebar seat could not find dsh\'s workspace region (class "*_regionArea") — pinned projects fall back to plain sidebar rows. A dsh update likely renamed it.')
      }
      return
    }
    region.before(host)
    if (!seatMounted) { setSeatMounted(true); notifyProjectsChanged() }
  }
  place()
  // Coalesce to one check per animation frame: this observer watches every
  // DOM mutation app-wide, and place() is cheap but not free.
  let raf = 0
  const schedule = (): void => {
    if (raf) return
    raf = requestAnimationFrame(() => { raf = 0; place() })
  }
  const mo = new MutationObserver(schedule)
  mo.observe(document.body, { childList: true, subtree: true })
  return () => { if (raf) cancelAnimationFrame(raf); mo.disconnect(); root.unmount(); host.remove(); setSeatMounted(false) }
}

/** Main panel behind a fallback pinned-project row: the Projects page, opened on that project. */
function PinnedProjectPanel({ slug }: { slug: string }): ReactNode {
  useEffect(() => { selectProject(slug) }, [slug])
  return <ProjectsPanel />
}

function ProjectsPanel(): ReactNode {
  useAssignments() // chat lists re-render when a move records a new assignment
  const ctx = appCtx
  if (!ctx) return null
  const t = ctx.locale.bind('projects')
  const list = ctx.sessions.list
  const snapshot = useSyncExternalStore(
    (cb) => list.subscribe(cb),
    () => list.getSnapshot(),
  )
  const allSessions = useMemo(
    () => Object.values(snapshot.byId) as SessionRow[],
    [snapshot],
  )
  const selected = useSelection()
  return (
    <div className="dshpx-root dshpx-page">
      {isRef(selected)
        ? <SharedPage t={t} refId={selected} />
        : selected
        ? <ProjectPage t={t} slug={selected} allSessions={allSessions} />
        : <ProjectsGrid t={t} allSessions={allSessions} />}
    </div>
  )
}

/** "vor 6 Tagen" under a week, else "14. Nov." (year added when not this year). */
function shortDate(ts: number): string {
  const days = Math.floor((Date.now() - ts) / 86_400_000)
  if (days < 7) return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(-days, 'day')
  const d = new Date(ts)
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
}
/** Last activity: newest chat in the project, else creation time. */
function lastActive(p: ProjectRow, all: SessionRow[]): number {
  return Math.max(new Date(p.createdAt).getTime() || 0, ...sessionsFor(p, all).map(r => r.updatedAt))
}
function openChat(id: string): void {
  const ws = appCtx!.get('uiWorkspace') as unknown as { openSession(target: string): void }
  ws.openSession(id)
  appCtx!.layout.selectPanel(null)
}

// ---------------------------------------------------------------------------
// Projects page: header (tabs, search, sort, new) + 2-column tile grid
// ---------------------------------------------------------------------------
function ProjectsGrid({ t, allSessions }: { t: Translate; allSessions: SessionRow[] }): ReactNode {
  const [rows, setRows] = useState<ProjectRow[] | null>(null)
  const [shared, setShared] = useState<SharedRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const checkCreate = useCallback(() => { if (pendingRequests.create) { pendingRequests.create = false; setCreating(true) } }, [])
  useEffect(checkCreate, [checkCreate])
  useOnProjectsChanged(checkCreate)
  const [archived, setArchived] = useState(false)
  const [byName, setByName] = useState(false)

  const load = useCallback(() => {
    setError(null)
    getJson('list')
      .then((d) => { setRows(Array.isArray(d?.projects) ? d.projects : []); setShared(Array.isArray(d?.shared) ? d.shared : []) })
      .catch(() => setError(t('error.generic')))
  }, [t])
  useEffect(load, [load])
  useOnProjectsChanged(load)

  const f = (filter ?? '').trim().toLowerCase()
  const visible = (rows ?? [])
    .filter(p => !!p.archived === archived)
    .filter(p => !f || p.name.toLowerCase().includes(f) || (p.description ?? '').toLowerCase().includes(f))
    .map(p => ({ p, at: lastActive(p, allSessions) }))
    .sort((a, b) => Number(!!b.p.starred) - Number(!!a.p.starred) || (byName ? a.p.name.localeCompare(b.p.name) : b.at - a.at))

  return (
    <div className="dshpx-page-inner">
      <h1 className="dshpx-page-title">{t('tree.title')}</h1>
      <div className="dshpx-toolbar">
        <div className="dshpx-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!archived} className="dshpx-tab" onClick={() => setArchived(false)}>{t('grid.yours')}</button>
          <button type="button" role="tab" aria-selected={archived} className="dshpx-tab" onClick={() => setArchived(true)}>{t('tree.archived')}</button>
        </div>
        <div className="dshpx-toolbar-end">
          {filter !== null && (
            <label className="dshpx-search">
              <SearchIcon size={13} />
              <input autoFocus value={filter} placeholder={t('tree.search')} onChange={(e) => setFilter(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') setFilter(null) }} />
            </label>
          )}
          <button type="button" className="dshpx-icon-btn" title={t('tree.search')} aria-pressed={filter !== null} onClick={() => setFilter(filter === null ? '' : null)}>
            <SearchIcon size={16} />
          </button>
          <button type="button" className="dshpx-icon-btn" title={byName ? t('grid.sort.name') : t('grid.sort.recent')} onClick={() => setByName(v => !v)}>
            <SortIcon size={16} />
          </button>
          <button type="button" className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" onClick={() => setCreating(true)}>{t('create.title')}</button>
        </div>
      </div>

      {creating && (
        <CreateForm t={t} onDone={(p) => { setCreating(false); notifyProjectsChanged(); selectProject(p.slug) }} onCancel={() => setCreating(false)} />
      )}
      {error && <ErrorBox t={t} message={error} onRetry={load} />}
      {!error && rows === null && <p className="dshpx-muted">{t('loading')}</p>}
      {!error && rows !== null && visible.length === 0 && (
        <p className="dshpx-muted">{rows.length === 0 ? t('empty.hint') : '—'}</p>
      )}

      <div className="dshpx-tiles">
        {visible.map(({ p, at }) => (
          <div key={p.slug} className="dshpx-tile" role="button" tabIndex={0}
            onClick={() => selectProject(p.slug)} onKeyDown={(e) => { if (e.key === 'Enter') selectProject(p.slug) }}>
            <span className="dshpx-tile-icon"><ProjectIcon size={18} /></span>
            <span className="dshpx-tile-text">
              <span className="dshpx-tile-name">{p.name}</span>
              <span className="dshpx-tile-date">{shortDate(at)}</span>
            </span>
            {p.starred && <PinFillIcon size={16} className="dshpx-tile-pin" />}
            <span className="dshpx-tile-more"><MoreButton label={t('menu.more')} onClick={(e) => openProjectMenu(e, p)} /></span>
          </div>
        ))}
      </div>

      {sharingEnabled && !archived && shared.length > 0 && (
        <>
          <h2 className="dshpx-recent-h">{t('shared.title')}</h2>
          <div className="dshpx-tiles">
            {shared.filter(p => !f || p.name.toLowerCase().includes(f)).map(p => (
              <div key={p.ref} className="dshpx-tile" role="button" tabIndex={0}
                onClick={() => selectProject(p.ref)} onKeyDown={(e) => { if (e.key === 'Enter') selectProject(p.ref) }}>
                <span className="dshpx-tile-icon"><ProjectIcon size={18} /></span>
                <span className="dshpx-tile-text">
                  <span className="dshpx-tile-name">{p.name}</span>
                  <span className="dshpx-tile-date">{t('shared.by').replace('{owner}', p.owner)}</span>
                </span>
                <span className="dshpx-badge">{t('shared.badge')}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/** New chat in the project folder, opened, with the first message queued. */
async function sendProjectChat(cwd: string, text: string, draftId: string | null): Promise<boolean> {
  const sessions = appCtx!.get('sessions') as any
  const id: string = draftId ?? await sessions.create({ cwd })
  openChat(id)
  const r = await sessions.using(id, { source: 'controllerOperation' }, async (ref: any) => {
    const b = await ref.ready
    return b.session.prompt([{ type: 'text', text }], 'queue')
  }).catch(() => null)
  return !!r?.ok
}

/**
 * dsh's model choice belongs to a session, so the project composer keeps one
 * empty draft chat in the project folder: reuse the blank one there, else
 * create it. Sending goes into this draft; blank chats stay out of "Recent".
 * The reuse check goes through dsh's own create(sessionId) so blankness is
 * re-validated under its writer — two views opening the same project at once
 * cannot mint two drafts (the old snapshot-find-then-create raced).
 */
function useDraftSession(cwd: string | undefined): string | null {
  const [id, setId] = useState<string | null>(null)
  useEffect(() => {
    setId(null)
    if (!cwd) return
    let live = true
    const rows = Object.values(appCtx!.sessions.list.getSnapshot().byId) as SessionRow[]
    const blank = rows.find(r => r.blank && r.origin !== 'subagent' && cwdOf(r) === cwd)
    void (appCtx!.get('sessions') as any)
      .create({ cwd, ...(blank ? { sessionId: blank.id } : {}) })
      .then((nid: string) => { if (live) setId(nid) })
      .catch(() => { if (live && blank) setId(blank.id) })
    return () => { live = false }
  }, [cwd])
  return id
}

/**
 * dsh's own composer model picker (the `conversation.input.model` seat),
 * rendered for the draft session. Hidden if dsh has no such seat.
 * ponytail: renders the slot entry's component directly; if dsh changes the
 * seat's props, the picker disappears and chats use dsh's default model —
 * warn once so the degradation is visible in the console.
 */
let modelPickerWarned = false
function ModelPicker({ sessionId }: { sessionId: string }): ReactNode {
  // dsh's picker needs the session's scope, so hold it open while shown.
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(false)
    let ref: { ready: Promise<unknown>; release(): void } | undefined
    try { ref = (appCtx!.sessions as any).retain(sessionId, { source: 'controllerOperation' }) } catch { return }
    let live = true
    ref!.ready.then(() => { if (live) setReady(true) }).catch(() => {})
    return () => { live = false; ref?.release() }
  }, [sessionId])
  const entry = (appCtx!.slots as any).entriesOfSlot?.('conversation.input.model')?.[0] as
    { component: (p: any) => ReactNode; inject?: (id: string) => Record<string, unknown> } | undefined
  const injected = useMemo(() => {
    if (!ready || !entry) return undefined
    try { return entry.inject?.(sessionId) } catch { return undefined }
  }, [entry, sessionId, ready])
  if (!entry) {
    if (!modelPickerWarned) {
      modelPickerWarned = true
      console.warn('deep-projects: no "conversation.input.model" slot found — the project composer\'s model picker is unavailable (chats use the default model).')
    }
    return null
  }
  if (!injected) return null
  const Picker = entry.component
  return <Picker locked={false} {...injected} t={appCtx!.locale.bind('model' as any)} renderSlot={(_n: string, _p: unknown, o?: { fallback?: ReactNode }) => o?.fallback ?? null} />
}

// ---------------------------------------------------------------------------
// Project page: breadcrumb, title, composer, recent chats | side rows
// ---------------------------------------------------------------------------
type SideModal = 'instructions' | 'knowledge' | 'memory' | 'edit' | 'share' | null
function ProjectPage({ t, slug, allSessions }: { t: Translate; slug: string; allSessions: SessionRow[] }): ReactNode {
  const [detail, setDetail] = useState<ProjectDetail | null>(null)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<SideModal>(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendErr, setSendErr] = useState(false)
  const draftId = useDraftSession(detail?.path)

  const load = useCallback(() => {
    setError(null)
    Promise.all([
      getJson('detail?slug=' + encodeURIComponent(slug)),
      getJson('notes?slug=' + encodeURIComponent(slug)),
    ])
      .then(([d, n]) => {
        if (d?.ok && d.project) { setDetail(d.project); setNotes(n?.notes ?? '') }
        else setError(t('error.generic'))
      })
      .catch(() => setError(t('error.generic')))
  }, [slug, t])
  useEffect(load, [load])
  useOnProjectsChanged(load)
  // "Edit" from the project "…" menu lands here.
  const checkEdit = useCallback(() => { if (pendingRequests.edit === slug) { pendingRequests.edit = null; setModal('edit') } }, [slug])
  useEffect(checkEdit, [checkEdit])
  useOnProjectsChanged(checkEdit)
  const checkShare = useCallback(() => { if (pendingRequests.share === slug) { pendingRequests.share = null; setModal('share') } }, [slug])
  useEffect(checkShare, [checkShare])
  useOnProjectsChanged(checkShare)

  const send = async () => {
    const body = text.trim()
    if (!body || !detail?.path || sending) return
    setSending(true); setSendErr(false)
    const ok = await sendProjectChat(detail.path, body, draftId).catch(() => false)
    setSending(false)
    if (ok) setText(''); else setSendErr(true)
  }
  const togglePin = async () => {
    if (!detail) return
    await postJson('star?slug=' + encodeURIComponent(detail.slug), { starred: !detail.starred }).catch(() => {})
    notifyProjectsChanged()
  }

  const chats = detail ? sessionsFor(detail, allSessions) : []
  const memCount = notes.split('\n').filter(l => /^\s*[-*]\s+\S/.test(l)).length

  return (
    <>
      <div className="dshpx-crumbs">
        <button type="button" className="dshpx-icon-btn dshpx-back" title={t('detail.back')} aria-label={t('detail.back')} onClick={() => selectProject(null)}><BackIcon size={16} /></button>
        <button type="button" className="dshpx-crumb" onClick={() => selectProject(null)}>{t('tree.title')}</button>
        <span className="dshpx-crumb-sep">/</span>
        {detail && (
          <button type="button" className="dshpx-crumb dshpx-crumb-cur" aria-haspopup="menu" onClick={(e) => openProjectMenu(e, detail)}>
            {detail.name} <ChevronIcon size={14} />
          </button>
        )}
        <span className="dshpx-crumbs-end">
          {detail && !detail.archived && (
            <button type="button" className="dshpx-icon-btn" title={detail.starred ? t('detail.unstar') : t('detail.star')} onClick={() => void togglePin()}>
              {detail.starred ? <PinFillIcon size={16} className="dshpx-pin-on" /> : <PinOutlineIcon size={16} />}
            </button>
          )}
        </span>
      </div>

      <div className="dshpx-page-inner">
        {error && <ErrorBox t={t} message={error} onRetry={load} />}
        {!error && detail === null && <p className="dshpx-muted">{t('loading')}</p>}
        {!error && detail !== null && (
          <div className="dshpx-proj">
            <div className="dshpx-proj-main">
              <h1 className="dshpx-page-title">{detail.name}</h1>
              {detail.description && <p className="dshpx-desc">{detail.description}</p>}
              {detail.archived && (
                <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" type="button" style={{ alignSelf: 'flex-start' }}
                  onClick={async () => { await postJson('archive?slug=' + encodeURIComponent(detail.slug), { archived: false }).catch(() => {}); notifyProjectsChanged() }}>
                  <UnarchiveIcon size={14} /> {t('menu.unarchive')}
                </button>
              )}
              <div className="dshpx-composer">
                <textarea
                  value={text} rows={2} disabled={sending || !detail.path} autoFocus
                  placeholder={t('page.composer').replace('{name}', detail.name)}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send() } }}
                />
                <div className="dshpx-composer-foot">
                  {draftId && <ModelPicker sessionId={draftId} />}
                  {sendErr && <span className="dshpx-err">{t('page.sendFailed')}</span>}
                  <button type="button" className="dshpx-send" title={t('page.send')} aria-label={t('page.send')} disabled={!text.trim() || sending} onClick={() => void send()}>
                    <SendIcon size={16} />
                  </button>
                </div>
              </div>

              <h2 className="dshpx-recent-h">{t('page.recent')}</h2>
              {chats.length === 0 && <p className="dshpx-muted">{t('page.noChats')}</p>}
              <div className="dshpx-recent">
                {chats.map(r => (
                  <div key={r.id} className="dshpx-recent-row" role="button" tabIndex={0}
                    onClick={() => openChat(r.id)} onKeyDown={(e) => { if (e.key === 'Enter') openChat(r.id) }}>
                    <ChatStatusDot sessionId={r.id} />
                    <span className="dshpx-recent-title">{sessionTitle(r, t)}</span>
                    <span className="dshpx-recent-date">{shortDate(r.updatedAt)}</span>
                    <span className="dshpx-recent-more"><MoreButton label={t('menu.more')} onClick={(e) => openChatMenu(e, r.id, sessionTitle(r, t))} /></span>
                  </div>
                ))}
              </div>
            </div>

            <aside className="dshpx-proj-side">
              <SideRow icon={<ProjectIcon size={16} />} label={t('goal.title')} meta={detail.goal ? '' : t('page.notSet')} action={t('memory.edit')} onClick={() => setModal('edit')} />
              <SideRow icon={<InstructionsIcon size={16} />} label={t('page.instructions')} action={t('memory.edit')} onClick={() => setModal('instructions')} />
              <SideRow icon={<PaperclipIcon size={16} />} label={t('page.knowledge')} meta={t('page.files').replace('{n}', String(detail.knowledge.length))} action={t('note.add')} onClick={() => setModal('knowledge')} />
              <SideRow icon={<MemoryIcon size={16} />} label={t('memory.title')} meta={memCount ? String(memCount) : ''} action={t('page.view')} onClick={() => setModal('memory')} />
              {sharingEnabled && <SideRow icon={<OpenIcon size={16} />} label={t('share.title')} action={t('share.manage')} onClick={() => setModal('share')} />}
              {detail.goal && <p className="dshpx-side-goal">{detail.goal}</p>}
              {detail.path && <p className="dshpx-path">{detail.path}</p>}
            </aside>
          </div>
        )}
      </div>

      {detail && modal && (
        <Modal open onClose={() => setModal(null)} closeLabel={t('delete.close')} className="dshpx-modal" contentClassName="dshpx-root"
          title={modal === 'edit' ? t('menu.edit') : modal === 'share' ? t('share.title') : modal === 'instructions' ? t('section.instructions') : modal === 'knowledge' ? t('section.knowledge') : t('memory.title')}>
          {modal === 'edit' && <EditProject t={t} detail={detail} onDone={() => setModal(null)} />}
          {modal === 'share' && <ShareDialog t={t} slug={detail.slug} />}
          {modal === 'instructions' && <InstructionsEditor t={t} detail={detail} onChange={load} />}
          {modal === 'knowledge' && <KnowledgeFiles t={t} detail={detail} onChange={load} />}
          {modal === 'memory' && <Memory t={t} slug={detail.slug} notes={notes} onSaved={setNotes} />}
        </Modal>
      )}
    </>
  )
}

function SideRow({ icon, label, meta, action, onClick }: { icon: ReactNode; label: string; meta?: string; action: string; onClick: () => void }): ReactNode {
  return (
    <button type="button" className="dshpx-side-item" onClick={onClick}>
      <span className="dshpx-side-item-icon">{icon}</span>
      <span className="dshpx-side-item-label">{label}</span>
      {meta && <span className="dshpx-side-item-meta">{meta}</span>}
      <span className="dshpx-side-item-action">{action}</span>
    </button>
  )
}

/** Owner dialog: list members, add by user name, remove. Server enforces; client validates the name shape. */
function ShareDialog({ t, slug }: { t: Translate; slug: string }): ReactNode {
  const [members, setMembers] = useState<string[] | null>(null)
  const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const path = 'share?slug=' + encodeURIComponent(slug)
  useEffect(() => {
    let live = true
    getJson(path).then(d => { if (!live) return; if (d?.ok) setMembers(d.members.map((m: { user: string }) => m.user)); else setErr(d?.error ?? t('share.failed')) })
      .catch(() => { if (live) setErr(t('share.failed')) })
    return () => { live = false }
  }, [path, t])
  const change = async (user: string, role: 'read' | null) => {
    setBusy(true); setErr(null)
    const d = await postJson(path, { user, role }).catch(() => null)
    setBusy(false)
    if (d?.ok) { setMembers(d.members.map((m: { user: string }) => m.user)); if (role) setName('') }
    else setErr(d?.error ?? t('share.failed'))
  }
  const user = name.trim()
  const valid = USER_NAME_RE.test(user)
  return (
    <div className="dshpx-head dshpx-edit">
      <p className="dshpx-hint">{t('share.hint')}</p>
      <div className="dshpx-label">{t('share.members')}
        {members === null ? <span className="dshpx-muted">{t('loading')}</span> : members.length === 0 ? <span className="dshpx-muted">{t('share.none')}</span> : (
          <ul className="dshpx-files">
            {members.map(u => (
              <li key={u} className="dshpx-file">
                <span className="dshpx-file-name">{u}</span>
                <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" disabled={busy} onClick={() => void change(u, null)}>{t('share.remove')}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <label className="dshpx-label">{t('share.user')}
        <div className="dshpx-input-row">
          <input className="dshpx-input" value={name} maxLength={64} autoFocus onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && valid && !busy) void change(user, 'read') }} />
          <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={!valid || busy} onClick={() => void change(user, 'read')}>{t('share.add')}</button>
        </div>
      </label>
      {user && !valid && <span className="dshpx-err">{t('share.invalid')}</span>}
      {err && <span className="dshpx-err">{err}</span>}
    </div>
  )
}

/** Read-only view of a project shared with me: goal, instructions, memory, file names. No edit, no chat. */
function SharedPage({ t, refId }: { t: Translate; refId: string }): ReactNode {
  const [detail, setDetail] = useState<ProjectDetail | null>(null)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const cur = useRef(refId)
  cur.current = refId
  const load = useCallback(() => {
    setError(null)
    const r = encodeURIComponent(refId)
    const stale = () => cur.current !== refId // a newer project was opened meanwhile
    Promise.all([getJson('detail?slug=' + r), getJson('notes?slug=' + r)])
      .then(([d, n]) => {
        if (stale()) return
        if (d?.ok && d.project) { setDetail(d.project); setNotes(n?.notes ?? '') }
        else setError(d?.code === 'notFound' ? t('shared.gone') : t('error.generic'))
      })
      .catch(() => { if (!stale()) setError(t('error.generic')) })
  }, [refId, t])
  useEffect(() => { setDetail(null); setNotes('') }, [refId])
  useEffect(load, [load])
  useOnProjectsChanged(load)
  const lines = notes.split('\n').filter(l => l.trim())
  return (
    <>
      <div className="dshpx-crumbs">
        <button type="button" className="dshpx-icon-btn dshpx-back" title={t('detail.back')} aria-label={t('detail.back')} onClick={() => selectProject(null)}><BackIcon size={16} /></button>
        <button type="button" className="dshpx-crumb" onClick={() => selectProject(null)}>{t('tree.title')}</button>
        <span className="dshpx-crumb-sep">/</span>
        <span className="dshpx-crumb dshpx-crumb-cur">{detail?.name ?? refId}</span>
      </div>
      <div className="dshpx-page-inner">
        {error && <ErrorBox t={t} message={error} onRetry={load} />}
        {!error && detail === null && <p className="dshpx-muted">{t('loading')}</p>}
        {!error && detail !== null && (
          <div className="dshpx-grid">
            <div className="dshpx-head">
              <div className="dshpx-head-row">
                <h1 className="dshpx-h1">{detail.name}</h1>
                <div className="dshpx-head-actions">
                  <span className="dshpx-badge">{t('shared.badge')}</span>
                  <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" type="button" disabled title={t('shared.noChat')}>
                    <NewChatIcon size={14} />{t('detail.newChat')}
                  </button>
                </div>
              </div>
              <p className="dshpx-desc">{t('shared.by').replace('{owner}', refId.slice(0, refId.indexOf(':')))}{detail.description ? ' · ' + detail.description : ''}</p>
              {detail.goal && <div className="dshpx-goal"><span className="dshpx-goal-label">{t('goal.title')}</span><p>{detail.goal}</p></div>}
            </div>
            <section className="dshpx-card">
              <h2 className="dshpx-h2">{t('section.instructions')}</h2>
              {detail.instructions ? <p className="dshpx-side-goal" style={{ margin: 0 }}>{detail.instructions}</p> : <p className="dshpx-muted">{t('page.notSet')}</p>}
            </section>
            <section className="dshpx-card">
              <h2 className="dshpx-h2">{t('memory.title')}</h2>
              {lines.length === 0 ? <p className="dshpx-muted">{t('note.empty')}</p> : (
                <ul className="dshpx-notes">
                  {lines.map((l, i) => {
                    const h = /^(#{1,6})\s+(.*)$/.exec(l)
                    return h ? <li key={i} className={`dshpx-note-h dshpx-note-h${Math.min(h[1].length, 4)}`}>{h[2]}</li>
                      : <li key={i} className="dshpx-note">{l.replace(/^[-*]\s+/, '')}</li>
                  })}
                </ul>
              )}
            </section>
            <section className="dshpx-card">
              <h2 className="dshpx-h2">{t('section.knowledge')}</h2>
              {detail.knowledge.length === 0 ? <p className="dshpx-muted">{t('page.files').replace('{n}', '0')}</p> : (
                <ul className="dshpx-files">
                  {detail.knowledge.map(f => (
                    <li key={f.name} className="dshpx-file">
                      <DocIcon size={15} />
                      <span className="dshpx-file-name" title={f.name}>{f.dir ? f.name + '/' : f.name}</span>
                      <span className="dshpx-file-size">{formatBytes(f.size)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  )
}

function EditProject({ t, detail, onDone }: { t: Translate; detail: ProjectDetail; onDone: () => void }): ReactNode {
  const [v, setV] = useState({ name: detail.name, description: detail.description ?? '', goal: detail.goal ?? '' })
  const [err, setErr] = useState(false)
  const save = async () => {
    const d = await postJson('rename?slug=' + encodeURIComponent(detail.slug), v).catch(() => null)
    if (!d?.ok) { setErr(true); return }
    notifyProjectsChanged(); onDone()
  }
  return (
    <div className="dshpx-head dshpx-edit">
      <label className="dshpx-label">{t('create.name')}
        <input className="dshpx-input" value={v.name} maxLength={60} autoFocus onChange={(e) => setV({ ...v, name: e.target.value })} />
      </label>
      <label className="dshpx-label">{t('create.description')}
        <input className="dshpx-input" value={v.description} placeholder={t('create.description.placeholder')} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </label>
      <label className="dshpx-label">{t('goal.title')}
        <textarea className="dshpx-textarea dshpx-goal-input" value={v.goal} placeholder={t('goal.placeholder')} maxLength={2000} onChange={(e) => setV({ ...v, goal: e.target.value })} />
      </label>
      <div className="dshpx-btns">
        {err && <span className="dshpx-err">{t('create.invalid')}</span>}
        <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={onDone}>{t('create.cancel')}</button>
        <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={!v.name.trim()} onClick={() => void save()}>{t('instructions.save')}</button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sidebar group: pinned projects in the sidebar column.
// Mounted by mountSidebarSeat right above dsh's workspace list:
// sits between the panel buttons and the session list. Row click opens the
// project page; the arrow (shown on hover) expands its chats. Only pinned projects appear — pin a project to list it here.
// ---------------------------------------------------------------------------
function ProjectsSidebarGroup(): ReactNode {
  useAssignments() // chat children re-render when a move records a new assignment
  const [rows, setRows] = useState<ProjectRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const selected = useSelection()
  const t = appCtx?.locale.bind('projects')

  const load = useCallback(() => {
    setError(null)
    getJson('list')
      .then((d) => {
        const list: ProjectRow[] = Array.isArray(d?.projects) ? d.projects : []
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        setRows(list.filter(p => p.starred && !p.archived))
      })
      .catch(() => {
        if (t) setError(t('error.generic'))
        setRows([])
      })
  }, [t])

  // Mount, and again whenever the selected project changes (pin toggles
  // happen in the detail pane and must surface here without a refresh).
  useEffect(() => { load() }, [load, selected])
  useOnProjectsChanged(load)

  // Sessions snapshot for chat children — always mounted so hook order stays
  // stable across the conditional returns below.
  const list = appCtx?.sessions.list
  const snapshot = useSyncExternalStore(
    (cb) => list?.subscribe(cb) ?? (() => () => {}),
    () => list?.getSnapshot() ?? EMPTY_SESSIONS,
  )
  const allSessions = useMemo(
    () => Object.values(snapshot.byId) as SessionRow[],
    [snapshot],
  )

  if (!t) return null
  if (error) return <span style={{ padding: '2px 8px', fontSize: 12, opacity: 0.7 }} title={t('error.generic')}>⚠</span>
  if (rows === null) return null
  if (rows.length === 0) return null

  const toggle = (slug: string) => {
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(slug)) next.delete(slug); else next.add(slug)
      return next
    })
  }
  const openChat = (id: string) => {
    const ws = appCtx!.get('uiWorkspace') as unknown as { openSession(target: string): void }
    ws.openSession(id)
    appCtx!.layout.selectPanel(null)
  }
  const openProject = showProject

  return (
    <nav className="dshpx-side" aria-label={t('nav')}>
      {rows.map((p) => {
        const isOpen = expanded.has(p.slug)
        const chats = sessionsFor(p, allSessions)
        return (
          <div key={p.slug}>
            <div
              className={`dshpx-side-row${isOpen ? ' dshpx-side-row-open' : ''}`}
              role="button"
              tabIndex={0}
              aria-expanded={isOpen}
              title={p.name}
              onClick={() => openProject(p.slug)}
              onKeyDown={(e) => { if (e.key === 'Enter') openProject(p.slug) }}
            >
              <LeadSlot open={isOpen} onToggle={() => toggle(p.slug)} label={isOpen ? t('tree.collapse') : t('tree.expand')} />
              <span className="dshpx-side-row-name">{p.name}</span>
              <span className="dshpx-side-actions">
                <MoreButton label={t('menu.more')} onClick={(e) => openProjectMenu(e, p)} />
                <button
                  className="dshpx-icon-btn"
                  title={t('row.newChat')}
                  disabled={!p.path}
                  onClick={(e) => { e.stopPropagation(); if (p.path) void startProjectChat(p.path) }}
                >
                  <NewChatIcon size={16} />
                </button>
              </span>
            </div>
            {isOpen && (
              <div className="dshpx-side-children">
                {chats.length === 0 && (
                  <span className="dshpx-empty">{t('sessions.empty')}</span>
                )}
                {chats.map((r) => (
                  <div key={r.id} className="dshpx-side-child" role="button" tabIndex={0} onClick={() => openChat(r.id)} onKeyDown={(e) => { if (e.key === 'Enter') openChat(r.id) }} title={sessionTitle(r, t)}>
                    <ChatStatusDot sessionId={r.id} />
                    <span className="dshpx-side-child-title">{sessionTitle(r, t)}</span>
                    <span className="dshpx-side-actions"><MoreButton label={t('menu.more')} onClick={(e) => openChatMenu(e, r.id, sessionTitle(r, t))} /></span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}

// ---------------------------------------------------------------------------
// Create form (used by the tree head)
// ---------------------------------------------------------------------------
function CreateForm({
  t, onDone, onCancel,
}: { t: Translate; onDone: (p: ProjectRow) => void; onCancel: () => void }): ReactNode {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const d = await postJson('create', { name, description })
      if (d?.ok && d.project) onDone(d.project)
      else setError(t('create.error'))
    } catch {
      setError(t('create.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dshpx-form">
      <label className="dshpx-label">
        {t('create.name')}
        <input
          className="dshpx-input" value={name} maxLength={60} autoFocus
          placeholder={t('create.name.placeholder')}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void submit() }}
        />
      </label>
      <label className="dshpx-label">
        {t('create.description')}
        <input
          className="dshpx-input" value={description}
          placeholder={t('create.description.placeholder')}
          onChange={(e) => setDescription(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void submit() }}
        />
      </label>
      {error && <span className="dshpx-err">{error}</span>}
      <div className="dshpx-btns">
        <button className="dshpx-btn dshpx-btn-primary" disabled={busy || !name.trim()} onClick={() => void submit()}>
          {t('create.submit')}
        </button>
        <button className="dshpx-btn dshpx-btn-ghost" onClick={onCancel}>{t('create.cancel')}</button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Right-sidebar "Project" header button — a folder glyph in the chat header's
// utilities row, shown only when the session's cwd maps to a project. Clicking
// opens the project's info tab (memories, instructions, knowledge).
// ---------------------------------------------------------------------------
// New-chat hero: one picker for dsh workspaces and projects, in dsh's own UI.
// - dsh's workspace chip is hidden (CSS); HeroPickerChip takes its place.
// - The menu lives inside dsh's `conversation.hero.workspace` slot (its
//   component is wrapped), so workspace picks keep dsh's own flow: draft
//   carry-over and the "Add workspace…" folder dialog.
// - dsh greys out its input for a chat outside any workspace, which is every
//   project chat; the wrapped `conversation.composer.bar` lifts that lock.
// ponytail: wrapping swaps the component on dsh's registered slot entry. If a
// dsh update changes that, project chats show dsh's greyed-out input again.
// ---------------------------------------------------------------------------
const PICKER_LIMIT = 5
const SCRATCH_SLUG = 'Chat' // always-there project for plain chats without files
let scratchRequested = false
const heroMenu = { open: false, anchor: null as HTMLElement | null, selected: undefined as string | undefined, subs: new Set<() => void>() }
function setHeroMenu(open: boolean, anchor?: HTMLElement | null, selected?: string): void {
  heroMenu.open = open
  if (anchor !== undefined) heroMenu.anchor = anchor
  if (selected !== undefined || open) heroMenu.selected = selected
  for (const fn of heroMenu.subs) fn()
}
function useHeroMenuOpen(): boolean {
  return useSyncExternalStore((cb) => { heroMenu.subs.add(cb); return () => { heroMenu.subs.delete(cb) } }, () => heroMenu.open)
}

/** Live, unarchived projects that have a folder. */
function useLiveProjects(): ProjectRow[] {
  const [rows, setRows] = useState<ProjectRow[]>([])
  const load = useCallback(() => {
    getJson('list').then((r) => { setRows(r?.ok ? (r.projects ?? []) : []) }).catch(() => { setRows([]) })
  }, [])
  useEffect(load, [load])
  useOnProjectsChanged(load)
  return useMemo(() => rows.filter(r => r.path && !r.archived)
    .sort((a, b) => Number(!!b.starred) - Number(!!a.starred) || a.name.localeCompare(b.name)), [rows])
}

/** The project a session belongs to: explicit move record first, then cwd. */
function projectOfSession(projects: readonly ProjectRow[], row: SessionRow | undefined): ProjectRow | undefined {
  if (!row) return undefined
  const a = assignments.get(row.id)
  if (a !== undefined) return projects.find(p => p.slug === a)
  const cwd = cwdOf(row)
  return cwd ? projects.find(p => cwdInProject(p, cwd)) : undefined
}

type WorkspaceItem = { workspaceId: string; title: string; sessionIds: readonly string[] }
function workspaceList(): { phase: string; items: WorkspaceItem[] } | undefined {
  return (appCtx?.get('workspaces') as any)?.list.getSnapshot()
}

/** Chip in place of dsh's workspace chip: the chat's project or workspace. */
function HeroPickerChip(props: PropsRuntime<'conversation.hero.options'>): ReactNode {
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

function workspaceTitle(title: string, localizedDefault: string): string {
  return title === 'default-workspace' ? localizedDefault : title
}

/** Wraps dsh's workspace picker: one menu with projects and workspaces. */
function wrapWorkspacePicker(Stock: (p: any) => ReactNode): (p: any) => ReactNode {
  const empty = new WeakMap<object, object>()
  return function DeepProjectsPicker(props: any): ReactNode {
    useAssignments() // recency sorting uses chat→project assignments
    const ours = useHeroMenuOpen()
    const [adding, setAdding] = useState(false)
    const projects = useLiveProjects()
    const workspaces = props.useWorkspaces((s: { items: WorkspaceItem[] }) => s.items) as WorkspaceItem[]
    const t = appCtx!.locale.bind('projects')
    const close = (): void => { setHeroMenu(false); setShowAll({ projects: false, workspaces: false }); props.onClose() }
    // Compact menu: the always-on "Chat" entry, then only the few most recent
    // projects and workspaces; "Show all" expands one group in place (no hover
    // submenus: they are fiddly to hit and break on touch).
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
    const projectRows = projects.filter(p => p.slug !== SCRATCH_SLUG)
      .map(p => ({ p, at: lastActive(p, rows) }))
      .sort((x, y) => Number(!!y.p.starred) - Number(!!x.p.starred) || y.at - x.at)
      .map(x => x.p)
    const workspaceRows = [...workspaces]
      .map(w => ({ w, at: Math.max(0, ...w.sessionIds.map(id => (snap.byId[id] as SessionRow | undefined)?.updatedAt ?? 0)) }))
      .sort((x, y) => y.at - x.at).map(x => x.w)
    const selectedId = ours ? heroMenu.selected : props.selectedId
    const visible = <Item,>(list: Item[], idOf: (x: Item) => string, all: boolean): Item[] => {
      if (all || list.length <= PICKER_LIMIT) return list
      const head = list.slice(0, PICKER_LIMIT)
      const sel = list.find(x => idOf(x) === selectedId)
      return sel && !head.includes(sel) ? [...head.slice(0, PICKER_LIMIT - 1), sel] : head
    }
    const moreRow = (id: string, total: number, shown: number, all: boolean): MenuEntry[] =>
      total <= PICKER_LIMIT ? [] : [{ id, label: all ? t('hero.showLess') : t('hero.showAll').replace('{n}', String(total)), icon: <ChevronIcon size={16} /> }]
    const pRows = visible(projectRows, p => 'p:' + p.slug, showAll.projects)
    const wRows = visible(workspaceRows, w => w.workspaceId, showAll.workspaces)
    const items: MenuEntry[] = [
      ...(scratch ? [{ id: 'p:' + SCRATCH_SLUG, label: t('hero.chat'), icon: <NewChatIcon size={16} /> } as MenuEntry] : []),
      ...(projectRows.length === 0 ? [] : [
        { type: 'label', id: 'label:projects', text: t('nav') } as MenuEntry,
        ...pRows.map(p => ({ id: 'p:' + p.slug, label: p.name, icon: p.starred ? <PinFillIcon size={16} /> : <ProjectIcon size={16} /> })),
        ...moreRow('::moreProjects', projectRows.length, pRows.length, showAll.projects),
      ]),
      ...(workspaceRows.length === 0 ? [] : [
        { type: 'label', id: 'label:workspaces', text: t('hero.workspaces') } as MenuEntry,
        ...wRows.map(w => ({ id: w.workspaceId, label: workspaceTitle(w.title, props.t('workspace.defaultName')), icon: <FolderClosedIcon size={16} /> })),
        ...moreRow('::moreWorkspaces', workspaceRows.length, wRows.length, showAll.workspaces),
      ]),
    ]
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

/** dsh-style delete confirmation (same Modal + red primary button as dsh's
 *  plugin-uninstall dialog), in its own short-lived React root. */
function confirmDelete(name: string): Promise<boolean> {
  const t = appCtx!.locale.bind('projects')
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  return new Promise((resolve) => {
    const done = (ok: boolean): void => { root.unmount(); host.remove(); resolve(ok) }
    root.render(
      <Modal
        open
        onClose={() => { done(false) }}
        title={t('delete.title').replace('{name}', name)}
        closeLabel={t('delete.close')}
        description={t('detail.delete.confirm')}
        footer={(
          <>
            <Button variant="outline" onClick={() => { done(false) }}>{t('create.cancel')}</Button>
            <Button variant="primary" className="dshpx-danger-btn" autoFocus onClick={() => { done(true) }}>{t('detail.delete')}</Button>
          </>
        )}
      />,
    )
  })
}

/** Wraps dsh's input bar: a blank project chat gets the normal, usable input. */
function wrapComposerBar(Stock: (p: any) => ReactNode): (p: any) => ReactNode {
  return function DeepProjectsComposerBar(props: any): ReactNode {
    const sid = props.sessionId as string | undefined
    if (props.disabled !== true || props.variant !== 'hero' || !sid || !appCtx) return <Stock {...props} />
    const row = (appCtx.get('sessions') as any)?.list.getSnapshot().byId[sid] as SessionRow | undefined
    if (!projectOfSession(moveTargets, row) || workspaceList()?.items.some(w => w.sessionIds.includes(sid))) return <Stock {...props} />
    const { disabled: _d, workspacePickerOpen: _o, onRequestWorkspace: _r, ...rest } = props
    return <Stock {...rest} placeholder={(appCtx.locale.bind('conversation') as (k: string) => string)('placeholder.hero')} />
  }
}

/** Swap the component of dsh's registered entry for `name`; undo on dispose.
 *  If dsh renames or removes the slot, say so loudly — the feature then
 *  degrades silently (greyed-out input / stock picker) otherwise. */
function wrapStockSlot(ctx: ClientContext, name: string, wrap: (c: any) => any): () => void {
  let entry: any
  let original: unknown
  let timer: ReturnType<typeof setTimeout> | undefined
  let tries = 0
  let warned = false
  const attempt = (): void => {
    entry = (ctx.slots as any).entriesOfSlot?.(name)?.[0]
    if (!entry) {
      if (++tries < 40) { timer = setTimeout(attempt, 250); return }
      if (!warned) {
        warned = true
        console.warn(`deep-projects: slot "${name}" never appeared (waited ~10s) — the related project feature will not activate. A dsh update likely renamed or removed it.`)
      }
      return
    }
    original = entry.component
    entry.component = wrap(original)
  }
  attempt()
  return () => { clearTimeout(timer); if (entry && original) entry.component = original }
}

function ProjectHeaderButton(props: PropsRuntime<'conversation.session.header.utilities'>): ReactNode {
  const t = props.t
  const { sessionId, useSessions } = props
  const row = useSessions(s => s.byId[sessionId] as SessionRow | undefined)
  const [rows, setRows] = useState<ProjectRow[] | null>(null)
  useAssignments() // re-render when a move records a new assignment

  // Reload on mount AND whenever a project changes elsewhere (create/move/
  // delete/pin) — a one-shot fetch goes stale for the life of the component.
  useEffect(() => {
    let live = true
    const load = (): void => {
      getJson('list')
        .then((r) => { if (live) setRows(r?.ok ? (r.projects ?? []) : null) })
        .catch(() => { if (live) setRows(null) })
    }
    load()
    projectsChangedListeners.add(load)
    return () => { live = false; projectsChangedListeners.delete(load) }
  }, [])

  const inProject = useMemo(() => !!projectOfSession(rows ?? [], row), [rows, row])

  if (!inProject) return null
  return (
    <button
      className="dshpx-header-btn"
      type="button"
      title={t('header.open')}
      onClick={() => appCtx?.sidebarRight.openTab('project')}
    >
      <FolderClosedIcon size={16} />
    </button>
  )
}

/**
 * Shared project content (head + quick memory + notes + knowledge +
 * instructions). Used by the main panel's right pane and by the right-sidebar
 * "Project" tab. `compact` trims the delete control for the narrow tab.
 */
function ProjectContent({ t, slug, compact }: { t: Translate; slug: string; compact?: boolean }): ReactNode {
  const [detail, setDetail] = useState<ProjectDetail | null>(null)
  const [notes, setNotes] = useState<string>('')
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setError(null)
    Promise.all([
      getJson('detail?slug=' + encodeURIComponent(slug)),
      getJson('notes?slug=' + encodeURIComponent(slug)),
    ])
      .then(([d, n]) => {
        if (d?.ok && d.project) { setDetail(d.project); setNotes(n?.notes ?? '') }
        else setError(t('error.generic'))
      })
      .catch(() => setError(t('error.generic')))
  }, [slug, t])

  useEffect(load, [load])
  const [editing, setEditing] = useState<{ name: string; description: string; goal: string } | null>(null)
  const [editErr, setEditErr] = useState(false)
  const checkEdit = useCallback(() => {
    if (pendingRequests.edit === slug && detail) { pendingRequests.edit = null; setEditing({ name: detail.name, description: detail.description ?? '', goal: detail.goal ?? '' }) }
  }, [slug, detail])
  useEffect(checkEdit, [checkEdit])
  useOnProjectsChanged(load)
  useOnProjectsChanged(checkEdit)
  useEffect(() => { setEditing(null) }, [slug])

  const saveEdit = async () => {
    if (!detail || !editing) return
    const d = await postJson('rename?slug=' + encodeURIComponent(detail.slug), { name: editing.name, description: editing.description, goal: editing.goal }).catch(() => null)
    if (!d?.ok) { setEditErr(true); return }
    setEditErr(false); setEditing(null); notifyProjectsChanged()
  }
  const togglePin = async () => {
    if (!detail) return
    await postJson('star?slug=' + encodeURIComponent(detail.slug), { starred: !detail.starred }).catch(() => {})
    notifyProjectsChanged()
  }
  const remove = async () => {
    if (!detail) return
    if (!await confirmDelete(detail.name)) return
    await postJson('delete?force=1&slug=' + encodeURIComponent(detail.slug)).catch(() => {})
    selectProject(null)
    notifyProjectsChanged()
  }

  return (
    <>
      {error && <ErrorBox t={t} message={error} onRetry={load} />}
      {!error && detail === null && <p className="dshpx-muted">{t('loading')}</p>}

      {!error && detail !== null && (
        <>
          {editing ? (
            <div className="dshpx-head dshpx-edit">
              <input className="dshpx-input dshpx-edit-name" value={editing.name} maxLength={60} autoFocus aria-label={t('create.name')}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') void saveEdit(); if (e.key === 'Escape') setEditing(null) }} />
              <input className="dshpx-input" value={editing.description} placeholder={t('create.description.placeholder')} aria-label={t('create.description')}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') void saveEdit(); if (e.key === 'Escape') setEditing(null) }} />
              <label className="dshpx-label">{t('goal.title')}
                <textarea className="dshpx-textarea dshpx-goal-input" value={editing.goal} placeholder={t('goal.placeholder')} maxLength={2000}
                  onChange={(e) => setEditing({ ...editing, goal: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null) }} />
              </label>
              <div className="dshpx-btns">
                {editErr && <span className="dshpx-err">{t('create.invalid')}</span>}
                <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => { setEditing(null); setEditErr(false) }}>{t('create.cancel')}</button>
                <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={!editing.name.trim()} onClick={() => void saveEdit()}>{t('instructions.save')}</button>
              </div>
            </div>
          ) : (
          <div className="dshpx-head">
            <div className="dshpx-head-row">
              <h1 className="dshpx-h1">{detail.name}</h1>
              <div className="dshpx-head-actions">
                {detail.archived && (
                  <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" type="button"
                    onClick={async () => { await postJson('archive?slug=' + encodeURIComponent(detail.slug), { archived: false }).catch(() => {}); notifyProjectsChanged() }}>
                    <UnarchiveIcon size={14} /> {t('menu.unarchive')}
                  </button>
                )}
                <button className="dshpx-icon-btn" type="button" title={t('menu.edit')} onClick={() => setEditing({ name: detail.name, description: detail.description ?? '', goal: detail.goal ?? '' })}>
                  <EditIcon size={16} />
                </button>
                <button className="dshpx-icon-btn" type="button" title={detail.starred ? t('detail.unstar') : t('detail.star')} onClick={() => void togglePin()}>
                  {detail.starred ? <PinFillIcon size={16} className="dshpx-pin-on" /> : <PinOutlineIcon size={16} />}
                </button>
                {!compact && (
                  <button className="dshpx-icon-btn dshpx-icon-btn-danger" type="button" title={t('detail.delete')} onClick={() => void remove()}>
                    <TrashIcon size={16} />
                  </button>
                )}
                <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" type="button" disabled={!detail.path} onClick={() => { if (detail.path) void startProjectChat(detail.path) }}>
                  <NewChatIcon size={14} />
                  {t('detail.newChat')}
                </button>
              </div>
            </div>
            {detail.description && <p className="dshpx-desc">{detail.description}</p>}
            {detail.path && <p className="dshpx-path">{detail.path}</p>}
            {detail.goal ? (
              <div className="dshpx-goal"><span className="dshpx-goal-label">{t('goal.title')}</span><p>{detail.goal}</p></div>
            ) : (
              <button type="button" className="dshpx-goal dshpx-goal-empty" onClick={() => setEditing({ name: detail.name, description: detail.description ?? '', goal: '' })}>
                <span className="dshpx-goal-label">{t('goal.title')}</span><p>{t('goal.empty')}</p>
              </button>
            )}
          </div>
          )}

          <div className="dshpx-grid">
            <Memory t={t} slug={detail.slug} notes={notes} onSaved={setNotes} />
            <KnowledgeFiles t={t} detail={detail} onChange={load} />
          </div>

          <InstructionsEditor t={t} detail={detail} onChange={load} />
        </>
      )}
    </>
  )
}

/**
 * Right-sidebar "Project" tab body. The tab is opened for the session whose cwd
 * maps to a project; it resolves that project from the session's cwd and renders
 * the shared content in the narrow tab column.
 */
function ProjectInfoBody(props: PropsRuntime<'sidebar.right.pane.tab'> & PropsLocale<'projects'>): ReactNode {
  const t = props.t
  const { sessionId, useSessions } = props
  const row = useSessions(s => s.byId[sessionId] as SessionRow | undefined)
  const [rows, setRows] = useState<ProjectRow[] | null>(null)
  useAssignments() // re-render when a move records a new assignment

  // Reload on mount AND whenever a project changes elsewhere (create/move/
  // delete/pin) — a one-shot fetch goes stale for the life of the component.
  useEffect(() => {
    let live = true
    const load = (): void => {
      getJson('list')
        .then((r) => { if (live) setRows(r?.ok ? (r.projects ?? []) : null) })
        .catch(() => { if (live) setRows(null) })
    }
    load()
    projectsChangedListeners.add(load)
    return () => { live = false; projectsChangedListeners.delete(load) }
  }, [])

  const project = useMemo(() => projectOfSession(rows ?? [], row) ?? null, [rows, row])

  return (
    <div className="dshpx-tabpane">
      <div className="dshpx-detail-inner">
        {rows === null && <p className="dshpx-muted">{t('loading')}</p>}
        {rows !== null && project === null && (
          <div className="dshpx-placeholder">
            <p className="dshpx-h1">{t('tab.project')}</p>
            <p className="dshpx-muted">{t('tab.project.hint')}</p>
          </div>
        )}
        {project !== null && (
          <>
            <p className="dshpx-hint">{t('tab.project.hint')}</p>
            <ProjectContent t={t} slug={project.slug} compact />
          </>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Memory card — the project memory (AGENTS.local.md, auto-loaded into every
// chat). Quick-add one line, or edit the whole list; agents update it too.
// ---------------------------------------------------------------------------
function Memory({ t, slug, notes, onSaved }: { t: Translate; slug: string; notes: string; onSaved: (notes: string) => void }): ReactNode {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const lines = notes.split('\n').filter(l => l.trim())
  const count = lines.filter(l => /^\s*[-*]\s/.test(l)).length

  const send = async (path: string, body: { text: string }) => {
    setStatus('saving')
    try {
      const d = await postJson(path + '?slug=' + encodeURIComponent(slug), body)
      if (!d?.ok) { setStatus('error'); return false }
      onSaved(d.notes ?? '')
      setStatus('idle')
      return true
    } catch { setStatus('error'); return false }
  }
  const add = async () => {
    if (text.trim() && status !== 'saving' && await send('note', { text })) setText('')
  }
  const save = async () => {
    if (draft !== null && await send('notes', { text: draft })) setDraft(null)
  }

  return (
    <section className="dshpx-card">
      <div className="dshpx-row-head">
        <h2 className="dshpx-h2">{t('memory.title')} {count > 0 && <span className="dshpx-count">{count}</span>}</h2>
        {draft === null && (
          <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => setDraft(notes)}>{t('memory.edit')}</button>
        )}
      </div>
      <p className="dshpx-hint">{t('memory.hint')}</p>
      {draft !== null ? (
        <>
          <textarea className="dshpx-textarea" value={draft} placeholder={t('memory.placeholder.edit')} onChange={(e) => setDraft(e.target.value)} autoFocus />
          <div className="dshpx-btns">
            {status === 'error' && <span className="dshpx-err">{t('note.error')}</span>}
            <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => { setDraft(null); setStatus('idle') }}>{t('create.cancel')}</button>
            <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={status === 'saving' || draft === notes} onClick={() => void save()}>{t('instructions.save')}</button>
          </div>
        </>
      ) : (
        <>
          <div className="dshpx-input-row">
            <input
              className="dshpx-input" value={text} placeholder={t('note.placeholder')} maxLength={2000}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void add() }}
            />
            <button className="dshpx-btn dshpx-btn-primary" disabled={!text.trim() || status === 'saving'} onClick={() => void add()}>
              <AddIcon size={14} /> {t('note.add')}
            </button>
          </div>
          {status === 'error' && <span className="dshpx-err">{t('note.error')}</span>}
          {lines.length === 0 ? (
            <p className="dshpx-muted">{t('note.empty')}</p>
          ) : (
            <ul className="dshpx-notes">
              {lines.map((l, i) => {
                const h = /^(#{1,6})\s+(.*)$/.exec(l)
                if (h) return <li key={i} className={`dshpx-note-h dshpx-note-h${Math.min(h[1].length, 4)}`}>{h[2]}</li>
                const m = /^(.*?)\s*_\((\d{4}-\d\d-\d\d)\)_\s*$/.exec(l.replace(/^[-*]\s+/, ''))
                return <li key={i} className="dshpx-note">{m ? m[1] : l.replace(/^[-*]\s+/, '')}{m && <span className="dshpx-note-date">{m[2]}</span>}</li>
              })}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Instructions editor
// ---------------------------------------------------------------------------
function InstructionsEditor({
  t, detail, onChange,
}: { t: Translate; detail: ProjectDetail; onChange: () => void }): ReactNode {
  const [text, setText] = useState(detail.instructions)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  useEffect(() => {
    setText(detail.instructions)
    setStatus('idle')
  }, [detail.slug, detail.instructions])

  const save = async () => {
    setStatus('saving')
    const d = await postJson('instructions?slug=' + encodeURIComponent(detail.slug), { text }).catch(() => null)
    setStatus(d?.ok ? 'saved' : 'error')
    if (d?.ok) onChange()
  }

  return (
    <section className="dshpx-card">
      <div className="dshpx-card-head">
        <h2 className="dshpx-h2">{t('section.instructions')}</h2>
        <p className="dshpx-hint">{t('instructions.hint')}</p>
      </div>
      <textarea
        className="dshpx-textarea" value={text}
        placeholder={t('instructions.placeholder')}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="dshpx-btns">
        {status === 'saved' && text === detail.instructions && <span className="dshpx-ok">{t('instructions.saved')}</span>}
        {status === 'error' && <span className="dshpx-err">{t('instructions.error')}</span>}
        <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={status === 'saving' || text === detail.instructions} onClick={() => void save()}>
          {t('instructions.save')}
        </button>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Uploads. Module-level store, so they keep running when the project view is
// closed or switched. Files go up as 8 MB pieces, several at once (adaptive:
// +1 after a clean streak, halved on a failure), each piece retried with
// backoff, a stalled piece aborted by a watchdog, and the server remembers
// which pieces landed so a retry or re-drop resumes instead of restarting.
// ---------------------------------------------------------------------------
const UPLOAD_PIECE_BYTES = 8 * 1024 * 1024
const UPLOAD_START_PARALLELISM = 3
const UPLOAD_MAX_PARALLELISM = 8
const UPLOAD_MAX_TRIES = 6
const UPLOAD_STALL_MS = 45_000 // no upload progress for this long = abort + retry the piece
const UPLOAD_SERVER_WORK_MS = 10 * 60_000 // server-side work after the last byte (zip unpack)

type UploadJob = { path: string; size: number; sent: number; state: 'wait' | 'up' | 'done' | 'err'; err?: string; file: File }
type UploadBatch = {
  slug: string; jobs: UploadJob[]; more: UploadJob[]; t0: number
  running: boolean; cancel: boolean; live: Set<XMLHttpRequest>
}
// The store lives on globalThis: a plugin hot reload (any rebuild or git pull
// that touches lib/) re-runs this module, and a module-level Map would be
// replaced by an empty one while the old uploader keeps running unseen.
const uploadStore: {
  batches: Map<string, UploadBatch>; refresh: Map<string, () => void>; listeners: Set<() => void>
  version: number; timer: ReturnType<typeof setTimeout> | null
} = ((globalThis as any).__dshpxUploads ??= { batches: new Map(), refresh: new Map(), listeners: new Set(), version: 0, timer: null })
const uploadBatches = uploadStore.batches
const uploadRefreshers = uploadStore.refresh // slug -> reload that project's file list
const uploadListeners = uploadStore.listeners
const emitUploadChange = (): void => { uploadStore.version++; uploadListeners.forEach(f => f()) }
const emitUploadProgress = (): void => { // throttled: progress events fire many times a second
  if (uploadStore.timer) return
  uploadStore.timer = setTimeout(() => { uploadStore.timer = null; emitUploadChange() }, 150)
}
const subscribeToUploads = (f: () => void): (() => void) => { uploadListeners.add(f); return () => { uploadListeners.delete(f) } }
function useUploads(): UploadBatch[] {
  useSyncExternalStore(subscribeToUploads, () => uploadStore.version, () => uploadStore.version)
  return Array.from(uploadBatches.values())
}

function sendWithXhr(
  url: string, body: Blob | null, onProgress: (n: number) => void, live: Set<XMLHttpRequest>,
): Promise<{ status: number; json: any }> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest()
    let timer: ReturnType<typeof setTimeout>
    const arm = (ms: number): void => { clearTimeout(timer); timer = setTimeout(() => x.abort(), ms) }
    const end = (): void => { clearTimeout(timer); live.delete(x) }
    live.add(x)
    x.open('POST', url)
    x.upload.onprogress = (e) => { arm(UPLOAD_STALL_MS); onProgress(e.loaded) }
    x.upload.onload = () => arm(UPLOAD_SERVER_WORK_MS)
    x.onerror = () => { end(); reject(new Error('network error')) }
    x.onabort = () => { end(); reject(new Error('stalled or cancelled')) }
    x.onload = () => {
      end()
      let json: any = null
      try { json = JSON.parse(x.responseText) } catch { /* proxy error page */ }
      resolve({ status: x.status, json })
    }
    arm(UPLOAD_STALL_MS)
    x.send(body)
  })
}

const sleepMs = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

/** One pass over every 'wait' job of the batch. Never throws; failures land on the job. */
async function runUploadBatch(b: UploadBatch): Promise<void> {
  const jobs = b.jobs
  const rt: Array<{ done: number; inflight: Map<number, number>; remaining: number; failed: boolean }> = []
  let target = UPLOAD_START_PARALLELISM
  let streak = 0
  let active = 0
  let exhausted = false
  let cursor = 0
  let queue: Array<[number, number]> = []

  const pieces = (j: number): number => Math.ceil(jobs[j].size / UPLOAD_PIECE_BYTES)
  const url = (j: number, extra: string): string =>
    apiUrl('knowledge-upload?slug=' + encodeURIComponent(b.slug) + '&name=' + encodeURIComponent(jobs[j].path) +
      '&total=' + jobs[j].size + '&chunk=' + UPLOAD_PIECE_BYTES + '&v=' + jobs[j].file.lastModified + extra)
  const upd = (j: number): void => {
    const r = rt[j]
    let s = r.done
    for (const n of r.inflight.values()) s += n
    jobs[j].sent = Math.min(s, jobs[j].size)
    emitUploadProgress()
  }
  const fail = (j: number, e: unknown): void => {
    jobs[j].state = 'err'
    jobs[j].err = (e as Error)?.message || 'failed'
    if (rt[j]) rt[j].failed = true
    emitUploadChange()
  }
  const done = (j: number): void => {
    jobs[j].state = 'done'
    jobs[j].sent = jobs[j].size
    emitUploadChange()
    uploadRefreshers.get(b.slug)?.() // show each file as soon as it lands
  }
  const onOk = (): void => { if (++streak >= target * 2 && target < UPLOAD_MAX_PARALLELISM) { target++; streak = 0; spawn() } }
  const onBad = (): void => { target = Math.max(1, target >> 1); streak = 0 }

  /** One request with retries. 4xx (except 408/429) is final; everything else backs off and retries. */
  const call = async (j: number, extra: string, body: Blob | null, onProg: (n: number) => void = () => {}): Promise<any> => {
    for (let fails = 0; ; ) {
      if (b.cancel) throw new Error('cancelled')
      try {
        const r = await sendWithXhr(url(j, extra), body, onProg, b.live)
        if (r.json?.ok) return r.json
        const err = Object.assign(new Error(r.json?.error || 'HTTP ' + r.status), {
          fatal: r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429,
        })
        throw err
      } catch (e) {
        if ((e as any).fatal || b.cancel || ++fails >= UPLOAD_MAX_TRIES) throw e
        onBad()
        await sleepMs(Math.min(1000 * 2 ** fails, 15000) * (0.5 + Math.random()))
      }
    }
  }

  /** Ask the server what it already has (resume), then list the pieces still to send. */
  const plan = async (j: number): Promise<number[]> => {
    const job = jobs[j]
    job.state = 'up'; job.err = undefined; job.sent = 0; emitUploadChange()
    const n = pieces(j)
    let got: number[] = []
    if (n > 1) {
      try { got = (await call(j, '&status=1', null)).got ?? [] } catch (e) { fail(j, e); return [] }
    }
    const have = new Set(got)
    let doneBytes = 0
    for (const i of have) doneBytes += Math.min(UPLOAD_PIECE_BYTES, job.size - i * UPLOAD_PIECE_BYTES)
    rt[j] = { done: doneBytes, inflight: new Map(), remaining: n - have.size, failed: false }
    upd(j)
    if (rt[j].remaining === 0) {
      try { await call(j, '&finish=1', null); done(j) } catch (e) { fail(j, e) }
      return []
    }
    return Array.from({ length: n }, (_, i) => i).filter(i => !have.has(i))
  }

  const piece = async (j: number, idx: number): Promise<void> => {
    const r = rt[j]
    if (r.failed) return
    const start = idx * UPLOAD_PIECE_BYTES
    const end = Math.min(start + UPLOAD_PIECE_BYTES, jobs[j].size)
    const single = pieces(j) === 1
    try {
      await call(j, '&idx=' + idx + (single ? '&finish=1' : ''), jobs[j].file.slice(start, end), (x) => { r.inflight.set(idx, x); upd(j) })
      r.inflight.delete(idx); r.done += end - start; upd(j); onOk()
      if (single) done(j)
      else if (--r.remaining === 0) { await call(j, '&finish=1', null); done(j) }
    } catch (e) {
      r.inflight.delete(idx)
      fail(j, e)
    }
  }

  // Hand out pieces one at a time; moving to the next file asks the server about it (serialised).
  let chain: Promise<unknown> = Promise.resolve()
  const take = (): Promise<[number, number] | null> => {
    const p = chain.then(async (): Promise<[number, number] | null> => {
      while (!queue.length) {
        if (b.cancel || cursor >= jobs.length) return null
        const j = cursor++
        if (jobs[j].state !== 'wait') continue
        queue = (await plan(j)).map(i => [j, i] as [number, number])
      }
      return queue.shift()!
    })
    chain = p.catch(() => null)
    return p
  }

  let finishAll: () => void = () => {}
  const worker = async (): Promise<void> => {
    try {
      while (active <= target) {
        const t = await take()
        if (!t) { exhausted = true; break }
        await piece(t[0], t[1])
      }
    } finally {
      active--
      if (exhausted && active === 0) finishAll()
      else spawn()
    }
  }
  function spawn(): void { while (!exhausted && active < target) { active++; void worker() } }
  await new Promise<void>((resolve) => { finishAll = resolve; spawn() })
}

async function runUploadsToCompletion(b: UploadBatch): Promise<void> {
  b.running = true; emitUploadChange()
  try {
    for (;;) {
      await runUploadBatch(b)
      if (!b.more.length) break
      b.jobs.push(...b.more.splice(0))
    }
  } finally {
    if (b.cancel) for (const j of b.jobs) if (j.state === 'wait' || j.state === 'up') { j.state = 'err'; j.err = 'cancelled' }
    b.cancel = false; b.running = false; emitUploadChange()
    uploadRefreshers.get(b.slug)?.()
  }
}

function startUploads(slug: string, items: Array<{ file: File; path: string }>): void {
  const jobs: UploadJob[] = items.filter(i => i.file.size > 0)
    .map(i => ({ path: i.path, size: i.file.size, sent: 0, state: 'wait' as const, file: i.file }))
  if (!jobs.length) return
  const prev = uploadBatches.get(slug)
  if (prev?.running) { prev.more.push(...jobs); emitUploadChange(); return } // joins the running batch
  const b: UploadBatch = { slug, jobs, more: [], t0: Date.now(), running: false, cancel: false, live: new Set() }
  uploadBatches.set(slug, b)
  void runUploadsToCompletion(b)
}
function retryUploads(slug: string): void {
  const b = uploadBatches.get(slug)
  if (!b || b.running) return
  for (const j of b.jobs) if (j.state === 'err') { j.state = 'wait'; j.err = undefined }
  b.t0 = Date.now()
  void runUploadsToCompletion(b)
}
function cancelUploads(slug: string): void {
  const b = uploadBatches.get(slug)
  if (!b?.running) return
  b.cancel = true
  b.live.forEach(x => x.abort())
}
function clearUploads(slug: string): void {
  if (!uploadBatches.get(slug)?.running) { uploadBatches.delete(slug); emitUploadChange() }
}

function formatEta(sec: number): string {
  if (sec < 60) return Math.ceil(sec) + 's'
  if (sec < 3600) return Math.ceil(sec / 60) + ' min'
  return Math.floor(sec / 3600) + ' h ' + Math.ceil((sec % 3600) / 60) + ' min'
}

function batchStats(b: UploadBatch) {
  const all = [...b.jobs, ...b.more]
  const size = all.reduce((a, j) => a + j.size, 0)
  const sent = all.reduce((a, j) => a + (j.state === 'done' ? j.size : j.sent), 0)
  const secs = Math.max((Date.now() - b.t0) / 1000, 0.001)
  const speed = sent / secs
  return {
    all, size, sent, speed,
    pct: size ? Math.floor((100 * sent) / size) : 0,
    files: all.filter(j => j.state === 'done').length,
    failed: all.filter(j => j.state === 'err').length,
    eta: speed > 0 && b.running ? formatEta((size - sent) / speed) : '',
  }
}

/** Progress for one batch: overall bar, speed/ETA, per-file rows, cancel/retry/clear. */
function projectName(slug: string): string { return moveTargets.find(p => p.slug === slug)?.name ?? slug }

function UploadPanel({ t, b, header }: { t: Translate; b: UploadBatch; header?: boolean }): ReactNode {
  const s = batchStats(b)
  const idle = !b.running
  return (
    <div className="dshpx-up">
      {header && (
        <div className="dshpx-up-head">
          <b>{(idle ? t('upload.titleDone') : t('upload.title')).replace('{name}', projectName(b.slug))}</b>
          <span>{t('upload.where')}{b.running && ` · ${t('upload.bgShort')}`}</span>
        </div>
      )}
      <div className="dshpx-up-row">
        <div className={`dshpx-bar dshpx-bar-all${idle && !s.failed ? ' dshpx-bar-ok' : ''}`}><i style={{ width: s.pct + '%' }} /></div>
        <b className={`dshpx-up-big${idle && !s.failed ? ' dshpx-ok' : ''}`}>{idle ? (s.failed ? '⚠' : <CheckIcon size={18} />) : s.pct + '%'}</b>
        {b.running && <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => cancelUploads(b.slug)}>{t('upload.cancel')}</button>}
        {idle && s.failed > 0 && <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => retryUploads(b.slug)}>{t('retry')}</button>}
        {idle && <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => clearUploads(b.slug)}>×</button>}
      </div>
      <div className="dshpx-up-sub">
        {s.files}/{s.all.length} {t('upload.files')} · {formatBytes(s.sent)} / {formatBytes(s.size)}
        {b.running && s.speed > 0 && ` · ${formatBytes(s.speed)}/s`}{s.eta && ` · ~${s.eta} ${t('upload.left')}`}{s.failed > 0 && ` · ${s.failed} ${t('upload.failed')}`}
      </div>
      {b.running && !header && <div className="dshpx-up-sub">{t('upload.bg')}</div>}
      {s.all.filter(j => j.state === 'up' || j.state === 'err').slice(0, 10).map(j => (
        <div key={j.path} className={`dshpx-up-row${j.state === 'err' ? ' dshpx-up-err' : ''}`}>
          <span className="dshpx-up-name" title={j.path}>{j.path}</span>
          <div className="dshpx-bar"><i style={{ width: (100 * j.sent / j.size) + '%' }} /></div>
          <span className="dshpx-up-pct">{j.state === 'err' ? (j.err ?? 'failed') : Math.floor((100 * j.sent) / j.size) + '%'}</span>
        </div>
      ))}
    </div>
  )
}

type RemoteUp = { slug: string; name: string; got: number; n: number; total: number; chunk: number }

/** Floating chip, visible everywhere while uploads exist; click it for the progress menu.
 *  Also shows uploads this page doesn't own (started before a reload, or in another tab),
 *  read from the server. */
function UploadDock({ t }: { t: Translate }): ReactNode {
  const batches = useUploads()
  const [open, setOpen] = useState(false)
  const [remote, setRemote] = useState<RemoteUp[]>([])
  const [speeds, setSpeeds] = useState<Record<string, number>>({})
  const [flash, setFlash] = useState(false) // a server-side upload finished: celebrate once, then go
  const [leaving, setLeaving] = useState(false)
  const wasActive = useRef(false)
  const running = batches.filter(b => b.running)
  useEffect(() => { // poll the server's list of active uploads
    let stop = false
    const last = new Map<string, { bytes: number; at: number }>()
    const tick = async (): Promise<void> => {
      const r = await getJson('uploads').catch(() => null)
      if (stop || !r?.ok) return
      const now = Date.now()
      const sp: Record<string, number> = {}
      for (const u of r.uploads as RemoteUp[]) {
        const key = u.slug + '/' + u.name
        const bytes = Math.min(u.got * u.chunk, u.total)
        const prev = last.get(key)
        if (prev && now > prev.at) sp[key] = Math.max(0, (bytes - prev.bytes) / ((now - prev.at) / 1000))
        last.set(key, { bytes, at: now })
      }
      setRemote(r.uploads); setSpeeds(sp)
    }
    void tick()
    const id = setInterval(() => void tick(), 3000)
    return () => { stop = true; clearInterval(id) }
  }, [])
  useEffect(() => {
    if (!running.length) return
    const warn = (e: BeforeUnloadEvent): void => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [running.length])
  useEffect(() => { // re-render once a second so speed/ETA keep moving between progress events
    if (!running.length) return
    const id = setInterval(emitUploadChange, 1000)
    return () => clearInterval(id)
  }, [running.length])
  // server-side uploads not covered by a batch running in this page
  const orphans = remote.filter(u => !running.some(b => b.slug === u.slug))
  const active = running.length > 0 || orphans.length > 0
  const failed = batches.reduce((a, b) => a + batchStats(b).failed, 0)
  const finished = !active && failed === 0 && (batches.length > 0 || flash)

  // an upload that only the server knew about just ended: show "finished" for a moment
  useEffect(() => {
    if (wasActive.current && !active && failed === 0 && batches.length === 0) setFlash(true)
    wasActive.current = active
  }, [active, failed, batches.length])
  // finished + menu closed: fade out after 6 s and drop the finished batches
  useEffect(() => {
    if (!finished || open) { setLeaving(false); return }
    const a = setTimeout(() => setLeaving(true), 6000)
    const b = setTimeout(() => {
      for (const x of uploadBatches.values()) if (!x.running) clearUploads(x.slug)
      setFlash(false); setLeaving(false)
    }, 6350)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [finished, open])
  useEffect(() => { if (!batches.length && !flash && !orphans.length) setOpen(false) }, [batches.length, flash, orphans.length])

  if (!batches.length && !orphans.length && !flash) return null
  const all = batches.map(batchStats)
  const size = all.reduce((a, s) => a + s.size, 0) + orphans.reduce((a, u) => a + u.total, 0)
  const sent = all.reduce((a, s) => a + s.sent, 0) + orphans.reduce((a, u) => a + Math.min(u.got * u.chunk, u.total), 0)
  const pct = size ? Math.floor((100 * sent) / size) : 0
  const label = active
    ? `${t('upload.dock')} ${pct}%`
    : failed ? `${failed} ${t('upload.failed')}` : t('upload.dockDone')
  return (
    <div className={`dshpx-dock${leaving ? ' dshpx-dock-leave' : ''}`}>
      {open && (
        <div className="dshpx-dock-pop">
          {batches.map(b => (
            <UploadPanel key={b.slug} t={t} b={b} header />
          ))}
          {orphans.map(u => {
            const key = u.slug + '/' + u.name
            const done = Math.min(u.got * u.chunk, u.total)
            const sp = speeds[key] ?? 0
            return (
              <div key={key} className="dshpx-up">
                <div className="dshpx-up-head">
                  <b>{t('upload.title').replace('{name}', projectName(u.slug))}</b>
                  <span>{t('upload.where')} · {t('upload.bgShort')}</span>
                </div>
                <div className="dshpx-up-row">
                  <span className="dshpx-up-name" title={u.name}>{u.name}</span>
                  <div className="dshpx-bar"><i style={{ width: (100 * done / u.total) + '%' }} /></div>
                  <span className="dshpx-up-pct">{Math.floor((100 * done) / u.total)}%</span>
                </div>
                <div className="dshpx-up-sub">
                  {formatBytes(done)} / {formatBytes(u.total)}{sp > 0 && ` · ${formatBytes(sp)}/s · ~${formatEta((u.total - done) / sp)} ${t('upload.left')}`}
                </div>
              </div>
            )
          })}
        </div>
      )}
      <button className={`dshpx-dock-chip${failed && !active ? ' dshpx-dock-bad' : ''}${finished ? ' dshpx-dock-ok' : ''}`} onClick={() => setOpen(o => !o)}>
        {active && <span className="dshpx-dock-spin" />}
        {finished && <CheckIcon size={15} />}
        <span>{label}</span>
        {!finished && <span className="dshpx-dock-mini"><i style={{ width: pct + '%' }} /></span>}
      </button>
    </div>
  )
}

let dockRoot: ReturnType<typeof createRoot> | null = null
let dockHost: HTMLElement | null = null
function mountUploadDock(): () => void {
  const t = appCtx!.locale.bind('projects') as Translate
  dockHost = document.body.appendChild(document.createElement('div'))
  dockRoot = createRoot(dockHost)
  dockRoot.render(<UploadDock t={t} />)
  return () => { dockRoot?.unmount(); dockHost?.remove(); dockRoot = null; dockHost = null }
}

// ---------------------------------------------------------------------------
// Knowledge files — drag-or-pick
// ---------------------------------------------------------------------------
function KnowledgeFiles({
  t, detail, onChange,
}: { t: Translate; detail: ProjectDetail; onChange: () => void }): ReactNode {
  const [dragOver, setDragOver] = useState(false)
  type Item = { file: File; path: string }
  const batch = useUploads().find(x => x.slug === detail.slug)
  const busy = false // uploads run in the background store; picking more just joins the batch
  // the background uploader reloads this list whenever a file lands
  useEffect(() => {
    uploadRefreshers.set(detail.slug, onChange)
    return () => { if (uploadRefreshers.get(detail.slug) === onChange) uploadRefreshers.delete(detail.slug) }
  }, [detail.slug, onChange])
  const send = (items: Item[]): void => startUploads(detail.slug, items)

  // picker: files, or a folder (webkitRelativePath keeps the folder structure)
  const upload = (files: FileList | null) =>
    send(Array.from(files ?? []).map(f => ({ file: f, path: (f as any).webkitRelativePath || f.name })))

  // drop: walk dropped folders via the entries API
  const walkEntry = async (entry: any, prefix: string, out: Item[]): Promise<void> => {
    if (entry.isFile) {
      const file: File = await new Promise((res, rej) => entry.file(res, rej))
      out.push({ file, path: prefix + entry.name })
    } else if (entry.isDirectory) {
      const reader = entry.createReader()
      for (;;) { // readEntries returns batches until empty
        const batch: any[] = await new Promise((res, rej) => reader.readEntries(res, rej))
        if (!batch.length) break
        for (const c of batch) await walkEntry(c, prefix + entry.name + '/', out)
      }
    }
  }
  const onDrop = async (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const dt = e.dataTransfer
    if (!dt) return
    const entries = Array.from(dt.items ?? []).map(i => (i as any).webkitGetAsEntry?.()).filter(Boolean)
    const items: Item[] = []
    if (entries.length) for (const en of entries) await walkEntry(en, '', items)
    else for (const f of Array.from(dt.files)) items.push({ file: f, path: f.name })
    void send(items)
  }

  const remove = async (name: string) => {
    await postJson('knowledge-delete?slug=' + encodeURIComponent(detail.slug) + '&name=' + encodeURIComponent(name)).catch(() => {})
    onChange()
  }

  return (
    <section
      className={`dshpx-card${dragOver ? ' dshpx-card-drag' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => void onDrop(e)}
    >
      <div className="dshpx-row-head">
        <h2 className="dshpx-h2">{t('section.knowledge')} {detail.knowledge.length > 0 && <span className="dshpx-count">{detail.knowledge.length}</span>}</h2>
        <label className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" style={{ cursor: 'pointer' }}>
          <AddIcon size={13} /> {t('knowledge.upload')}
          <input
            type="file" multiple style={{ display: 'none' }}
            disabled={busy}
            onChange={(e) => { void upload(e.target.files); e.target.value = '' }}
          />
        </label>
        <label className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" style={{ cursor: 'pointer' }}>
          <AddIcon size={13} /> {t('knowledge.uploadFolder')}
          <input
            type="file" multiple style={{ display: 'none' }} disabled={busy}
            {...({ webkitdirectory: '' } as any)}
            onChange={(e) => { void upload(e.target.files); e.target.value = '' }}
          />
        </label>
      </div>
      <p className="dshpx-hint">{t('knowledge.hint')}</p>
      {batch && <UploadPanel t={t} b={batch} />}
      {detail.knowledge.length === 0 ? (
        <label className="dshpx-drop">
          <DocIcon size={20} />
          {t('knowledge.drop')}
          <input type="file" multiple style={{ display: 'none' }} disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = '' }} />
        </label>
      ) : (
        <ul className="dshpx-files">
          {detail.knowledge.map((f) => (
            <li key={f.name} className="dshpx-file">
              <DocIcon size={15} />
              <span className="dshpx-file-name" title={f.name}>{f.dir ? f.name + '/' : f.name}</span>
              <span className="dshpx-file-size">{formatBytes(f.size)}</span>
              <button className="dshpx-icon-btn dshpx-icon-btn-danger" title={t('knowledge.delete')} onClick={() => void remove(f.name)}>
                <TrashIcon size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function formatBytes(n: number): string {
  if (n < 1024) return n + ' B'
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'
  if (n < 1024 ** 3) return (n / 1024 / 1024).toFixed(1) + ' MB'
  return (n / 1024 ** 3).toFixed(2) + ' GB'
}

// ---------------------------------------------------------------------------
// Small shared bits
// ---------------------------------------------------------------------------
function ErrorBox({ t, message, onRetry }: { t: Translate; message: string; onRetry: () => void }): ReactNode {
  return (
    <div className="dshpx-notice">
      <span>{message || t('error.generic')}</span>
      <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={onRetry}>{t('retry')}</button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// apply
// ---------------------------------------------------------------------------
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
