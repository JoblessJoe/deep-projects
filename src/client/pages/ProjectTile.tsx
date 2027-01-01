import type { ReactNode } from 'react'
import { IconPinFillRegular as PinFillIcon, IconGoalOutlineRegular as ProjectIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { MoreButton } from '../components/MoreButton.js'
import { shortDate } from '../format/shortDate.js'
import { openProjectMenu } from '../menus/contextMenus.js'
import { selectProject } from '../state/selection.js'
import type { ProjectRow, Translate } from '../types.js'

/** One project card on the tiles page: icon, name, last activity, pin mark and "…" menu. */
export function ProjectTile({ t, project: p, lastActiveAt }: { t: Translate; project: ProjectRow; lastActiveAt: number }): ReactNode {
  return (
    <div className="dshpx-tile" role="button" tabIndex={0}
      onClick={() => selectProject(p.slug)} onKeyDown={(e) => { if (e.key === 'Enter') selectProject(p.slug) }}>
      <span className="dshpx-tile-icon"><ProjectIcon size={18} /></span>
      <span className="dshpx-tile-text">
        <span className="dshpx-tile-name">{p.name}</span>
        <span className="dshpx-tile-date">{shortDate(lastActiveAt)}</span>
      </span>
      {p.starred && <PinFillIcon size={16} className="dshpx-tile-pin" />}
      <span className="dshpx-tile-more"><MoreButton label={t('menu.more')} onClick={(e) => openProjectMenu(e, p)} /></span>
    </div>
  )
}
