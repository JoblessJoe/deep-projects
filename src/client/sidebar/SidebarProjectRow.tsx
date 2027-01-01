import type { ReactNode } from 'react'
import { IconNewChatOutlineRegular as NewChatIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { LeadSlot } from '../components/LeadSlot.js'
import { MoreButton } from '../components/MoreButton.js'
import { openChatMenu, openProjectMenu, showProject } from '../menus/contextMenus.js'
import { ChatStatusDot } from '../sessions/ChatStatusDot.js'
import { openChat, startProjectChat } from '../sessions/chatActions.js'
import { sessionTitle } from '../sessions/sessionRows.js'
import type { ProjectRow, SessionRow, Translate } from '../types.js'

type RowProps = { t: Translate; project: ProjectRow; open: boolean; chats: SessionRow[]; onToggle: () => void }

/** One pinned project in the sidebar: row (open / expand arrow / "…" / new chat) and, when expanded, its chats. */
export function SidebarProjectRow({ t, project: p, open, chats, onToggle }: RowProps): ReactNode {
  return (
    <div>
      <div
        className={`dshpx-side-row${open ? ' dshpx-side-row-open' : ''}`}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        title={p.name}
        onClick={() => showProject(p.slug)}
        onKeyDown={(e) => { if (e.key === 'Enter') showProject(p.slug) }}
      >
        <LeadSlot open={open} onToggle={onToggle} label={open ? t('tree.collapse') : t('tree.expand')} />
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
      {open && (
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
}
