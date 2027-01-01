import type { ReactNode } from 'react'
import { MoreButton } from '../components/MoreButton.js'
import { shortDate } from '../format/shortDate.js'
import { openChatMenu } from '../menus/contextMenus.js'
import { ChatStatusDot } from '../sessions/ChatStatusDot.js'
import { openChat } from '../sessions/chatActions.js'
import { sessionTitle } from '../sessions/sessionRows.js'
import type { SessionRow, Translate } from '../types.js'

/** "Recent" list: the project's chats, newest first, with status dot and chat menu. */
export function RecentChats({ t, chats }: { t: Translate; chats: SessionRow[] }): ReactNode {
  return (
    <>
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
    </>
  )
}
