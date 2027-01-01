import type { ReactNode } from 'react'
import { IconCheckOutlineRegular as CheckIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { formatBytes } from '../format/formatBytes.js'
import { moveTargets } from '../state/moveTargets.js'
import type { Translate } from '../types.js'
import { cancelUploads, clearUploads, retryUploads } from './uploadActions.js'
import { batchStats } from './uploadStats.js'
import type { UploadBatch } from './uploadTypes.js'

/** Progress for one batch: overall bar, speed/ETA, per-file rows, cancel/retry/clear. */
export function projectName(slug: string): string { return moveTargets.find(p => p.slug === slug)?.name ?? slug }

export function UploadPanel({ t, b, header }: { t: Translate; b: UploadBatch; header?: boolean }): ReactNode {
  const s = batchStats(b)
  const idle = !b.running
  return (
    <div className="dshpx-up">
      {header && (
        <div className="dshpx-up-head">
          <b>{(idle ? t('upload.titleDone') : t('upload.title')).replace('{name}', projectName(b.slug))}</b>
          <span>{t('upload.where')}{b.running && ` · ${t('upload.bgShort')}`}</span>
        </div>
      )}
      <div className="dshpx-up-row">
        <div className={`dshpx-bar dshpx-bar-all${idle && !s.failed ? ' dshpx-bar-ok' : ''}`}><i style={{ width: s.pct + '%' }} /></div>
        <b className={`dshpx-up-big${idle && !s.failed ? ' dshpx-ok' : ''}`}>{idle ? (s.failed ? '⚠' : <CheckIcon size={18} />) : s.pct + '%'}</b>
        {b.running && <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => cancelUploads(b.slug)}>{t('upload.cancel')}</button>}
        {idle && s.failed > 0 && <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => retryUploads(b.slug)}>{t('retry')}</button>}
        {idle && <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => clearUploads(b.slug)}>×</button>}
      </div>
      <div className="dshpx-up-sub">
        {s.files}/{s.all.length} {t('upload.files')} · {formatBytes(s.sent)} / {formatBytes(s.size)}
        {b.running && s.speed > 0 && ` · ${formatBytes(s.speed)}/s`}{s.eta && ` · ~${s.eta} ${t('upload.left')}`}{s.failed > 0 && ` · ${s.failed} ${t('upload.failed')}`}
      </div>
      {b.running && !header && <div className="dshpx-up-sub">{t('upload.bg')}</div>}
      {s.all.filter(j => j.state === 'up' || j.state === 'err').slice(0, 10).map(j => (
        <div key={j.path} className={`dshpx-up-row${j.state === 'err' ? ' dshpx-up-err' : ''}`}>
          <span className="dshpx-up-name" title={j.path}>{j.path}</span>
          <div className="dshpx-bar"><i style={{ width: (100 * j.sent / j.size) + '%' }} /></div>
          <span className="dshpx-up-pct">{j.state === 'err' ? (j.err ?? 'failed') : Math.floor((100 * j.sent) / j.size) + '%'}</span>
        </div>
      ))}
    </div>
  )
}
