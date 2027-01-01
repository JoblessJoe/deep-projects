import type { ReactNode } from 'react'
import { formatBytes } from '../format/formatBytes.js'
import type { Translate } from '../types.js'
import { projectName } from './UploadPanel.js'
import { formatEta } from './uploadStats.js'
import type { RemoteUp } from './uploadTypes.js'

/** Progress row for an upload the server knows about but this page does not run (started before a reload or in another tab). */
export function RemoteUploadRow({ t, upload: u, speed: sp }: { t: Translate; upload: RemoteUp; speed: number }): ReactNode {
  const done = Math.min(u.got * u.chunk, u.total)
  return (
    <div className="dshpx-up">
      <div className="dshpx-up-head">
        <b>{t('upload.title').replace('{name}', projectName(u.slug))}</b>
        <span>{t('upload.where')} · {t('upload.bgShort')}</span>
      </div>
      <div className="dshpx-up-row">
        <span className="dshpx-up-name" title={u.name}>{u.name}</span>
        <div className="dshpx-bar"><i style={{ width: (100 * done / u.total) + '%' }} /></div>
        <span className="dshpx-up-pct">{Math.floor((100 * done) / u.total)}%</span>
      </div>
      <div className="dshpx-up-sub">
        {formatBytes(done)} / {formatBytes(u.total)}{sp > 0 && ` · ${formatBytes(sp)}/s · ~${formatEta((u.total - done) / sp)} ${t('upload.left')}`}
      </div>
    </div>
  )
}
