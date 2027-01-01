import type { ReactNode } from 'react'

export function SideRow({ icon, label, meta, action, onClick }: { icon: ReactNode; label: string; meta?: string; action: string; onClick: () => void }): ReactNode {
  return (
    <button type="button" className="dshpx-side-item" onClick={onClick}>
      <span className="dshpx-side-item-icon">{icon}</span>
      <span className="dshpx-side-item-label">{label}</span>
      {meta && <span className="dshpx-side-item-meta">{meta}</span>}
      <span className="dshpx-side-item-action">{action}</span>
    </button>
  )
}
