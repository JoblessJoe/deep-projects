import type { ReactNode } from 'react'
import { IconTrashOutlineRegular as TrashIcon, IconEditOutlineRegular as EditIcon, IconUnarchiveOutlineRegular as UnarchiveIcon, IconPinFillRegular as PinFillIcon, IconPinOutlineRegular as PinOutlineIcon, IconNewChatOutlineRegular as NewChatIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { postJson } from '../api/hostApi.js'
import type { ProjectEdit } from './ProjectInlineEditor.js'
import { startProjectChat } from '../sessions/chatActions.js'
import { notifyProjectsChanged } from '../state/projectsChanged.js'
import type { ProjectDetail, Translate } from '../types.js'

type HeaderProps = {
  t: Translate
  detail: ProjectDetail
  compact?: boolean
  onEdit: (edit: ProjectEdit) => void
  onTogglePin: () => void
  onRemove: () => void
}

/** Project title row with actions (unarchive, edit, pin, delete, new chat), description, path and goal. */
export function ProjectHeader({ t, detail, compact, onEdit, onTogglePin, onRemove }: HeaderProps): ReactNode {
  return (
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
          <button className="dshpx-icon-btn" type="button" title={t('menu.edit')} onClick={() => onEdit({ name: detail.name, description: detail.description ?? '', goal: detail.goal ?? '' })}>
            <EditIcon size={16} />
          </button>
          <button className="dshpx-icon-btn" type="button" title={detail.starred ? t('detail.unstar') : t('detail.star')} onClick={() => onTogglePin()}>
            {detail.starred ? <PinFillIcon size={16} className="dshpx-pin-on" /> : <PinOutlineIcon size={16} />}
          </button>
          {!compact && (
            <button className="dshpx-icon-btn dshpx-icon-btn-danger" type="button" title={t('detail.delete')} onClick={() => onRemove()}>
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
        <button type="button" className="dshpx-goal dshpx-goal-empty" onClick={() => onEdit({ name: detail.name, description: detail.description ?? '', goal: '' })}>
          <span className="dshpx-goal-label">{t('goal.title')}</span><p>{t('goal.empty')}</p>
        </button>
      )}
    </div>
  )
}
