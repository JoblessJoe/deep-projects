import type { ReactNode } from 'react'
import { IconTriangleRightFillRegular as TriangleIcon, IconGoalOutlineRegular as ProjectIcon } from '@deepseek-ai/dsh-client-ui-primitives'

/** Leading slot like dsh's workspace rows: closed/open folder, swaps to the
 *  expand arrow on row hover. Only the arrow toggles; the row click opens. */
export function LeadSlot({ open, onToggle, label }: { open: boolean; onToggle: () => void; label: string }): ReactNode {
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
