import type { ReactNode } from 'react'
import { IconPinFillRegular as PinFillIcon, IconPinOutlineRegular as PinOutlineIcon, IconChevronLeftOutlineRegular as BackIcon, IconChevronDownOutlineRegular as ChevronIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { openProjectMenu } from '../menus/contextMenus.js'
import { selectProject } from '../state/selection.js'
import type { ProjectDetail, Translate } from '../types.js'

/** Back arrow, "Projects / <name>" trail (the name opens the project menu) and the pin toggle. */
export function ProjectBreadcrumbs({ t, detail, onTogglePin }: { t: Translate; detail: ProjectDetail | null; onTogglePin: () => void }): ReactNode {
  return (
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
          <button type="button" className="dshpx-icon-btn" title={detail.starred ? t('detail.unstar') : t('detail.star')} onClick={() => onTogglePin()}>
            {detail.starred ? <PinFillIcon size={16} className="dshpx-pin-on" /> : <PinOutlineIcon size={16} />}
          </button>
        )}
      </span>
    </div>
  )
}
