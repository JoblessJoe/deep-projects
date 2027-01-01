import type { ReactNode } from 'react'
import { IconGoalOutlineRegular as ProjectIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { selectProject } from '../state/selection.js'
import type { SharedRow, Translate } from '../types.js'

/** One card for a read-only project another user shared with me. */
export function SharedProjectTile({ t, project: p }: { t: Translate; project: SharedRow }): ReactNode {
  return (
    <div className="dshpx-tile" role="button" tabIndex={0}
      onClick={() => selectProject(p.ref)} onKeyDown={(e) => { if (e.key === 'Enter') selectProject(p.ref) }}>
      <span className="dshpx-tile-icon"><ProjectIcon size={18} /></span>
      <span className="dshpx-tile-text">
        <span className="dshpx-tile-name">{p.name}</span>
        <span className="dshpx-tile-date">{t('shared.by').replace('{owner}', p.owner)}</span>
      </span>
      <span className="dshpx-badge">{t('shared.badge')}</span>
    </div>
  )
}
