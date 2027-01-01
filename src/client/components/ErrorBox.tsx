import type { ReactNode } from 'react'
import type { Translate } from '../types.js'

export function ErrorBox({ t, message, onRetry }: { t: Translate; message: string; onRetry: () => void }): ReactNode {
  return (
    <div className="dshpx-notice">
      <span>{message || t('error.generic')}</span>
      <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={onRetry}>{t('retry')}</button>
    </div>
  )
}
