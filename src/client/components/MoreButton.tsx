import type { ReactNode } from 'react'
import { IconEllipsisOutlineRegular as MoreIcon } from '@deepseek-ai/dsh-client-ui-primitives'

export function MoreButton({ label, onClick }: { label: string; onClick: (e: any) => void }): ReactNode {
  return <button type="button" className="dshpx-icon-btn dshpx-more" title={label} aria-label={label} aria-haspopup="menu" onClick={onClick} onKeyDown={(e) => e.stopPropagation()}><MoreIcon size={16} /></button>
}
