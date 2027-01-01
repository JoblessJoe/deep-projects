import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { IconCheckOutlineRegular as CheckIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { getJson } from '../api/hostApi.js'
import { formatBytes } from '../format/formatBytes.js'
import type { Translate } from '../types.js'
import { UploadPanel, projectName } from './UploadPanel.js'
import { clearUploads } from './uploadActions.js'
import { batchStats, formatEta } from './uploadStats.js'
import { emitUploadChange, uploadBatches, useUploads } from './uploadStore.js'
import type { RemoteUp } from './uploadTypes.js'

/** Floating chip, visible everywhere while uploads exist; click it for the progress menu.
 *  Also shows uploads this page doesn't own (started before a reload, or in another tab),
 *  read from the server. */
export function UploadDock({ t }: { t: Translate }): ReactNode {
  const batches = useUploads()
  const [open, setOpen] = useState(false)
  const [remote, setRemote] = useState<RemoteUp[]>([])
  const [speeds, setSpeeds] = useState<Record<string, number>>({})
  const [flash, setFlash] = useState(false) // a server-side upload finished: celebrate once, then go
  const [leaving, setLeaving] = useState(false)
  const wasActive = useRef(false)
  const running = batches.filter(b => b.running)
  useEffect(() => { // poll the server's list of active uploads
    let stop = false
    const last = new Map<string, { bytes: number; at: number }>()
    const tick = async (): Promise<void> => {
      const r = await getJson('uploads').catch(() => null)
      if (stop || !r?.ok) return
      const now = Date.now()
      const sp: Record<string, number> = {}
      for (const u of r.uploads as RemoteUp[]) {
        const key = u.slug + '/' + u.name
        const bytes = Math.min(u.got * u.chunk, u.total)
        const prev = last.get(key)
        if (prev && now > prev.at) sp[key] = Math.max(0, (bytes - prev.bytes) / ((now - prev.at) / 1000))
        last.set(key, { bytes, at: now })
      }
      setRemote(r.uploads); setSpeeds(sp)
    }
    void tick()
    const id = setInterval(() => void tick(), 3000)
    return () => { stop = true; clearInterval(id) }
  }, [])
  useEffect(() => {
    if (!running.length) return
    const warn = (e: BeforeUnloadEvent): void => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [running.length])
  useEffect(() => { // re-render once a second so speed/ETA keep moving between progress events
    if (!running.length) return
    const id = setInterval(emitUploadChange, 1000)
    return () => clearInterval(id)
  }, [running.length])
  // server-side uploads not covered by a batch running in this page
  const orphans = remote.filter(u => !running.some(b => b.slug === u.slug))
  const active = running.length > 0 || orphans.length > 0
  const failed = batches.reduce((a, b) => a + batchStats(b).failed, 0)
  const finished = !active && failed === 0 && (batches.length > 0 || flash)

  // an upload that only the server knew about just ended: show "finished" for a moment
  useEffect(() => {
    if (wasActive.current && !active && failed === 0 && batches.length === 0) setFlash(true)
    wasActive.current = active
  }, [active, failed, batches.length])
  // finished + menu closed: fade out after 6 s and drop the finished batches
  useEffect(() => {
    if (!finished || open) { setLeaving(false); return }
    const a = setTimeout(() => setLeaving(true), 6000)
    const b = setTimeout(() => {
      for (const x of uploadBatches.values()) if (!x.running) clearUploads(x.slug)
      setFlash(false); setLeaving(false)
    }, 6350)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [finished, open])
  useEffect(() => { if (!batches.length && !flash && !orphans.length) setOpen(false) }, [batches.length, flash, orphans.length])

  if (!batches.length && !orphans.length && !flash) return null
  const all = batches.map(batchStats)
  const size = all.reduce((a, s) => a + s.size, 0) + orphans.reduce((a, u) => a + u.total, 0)
  const sent = all.reduce((a, s) => a + s.sent, 0) + orphans.reduce((a, u) => a + Math.min(u.got * u.chunk, u.total), 0)
  const pct = size ? Math.floor((100 * sent) / size) : 0
  const label = active
    ? `${t('upload.dock')} ${pct}%`
    : failed ? `${failed} ${t('upload.failed')}` : t('upload.dockDone')
  return (
    <div className={`dshpx-dock${leaving ? ' dshpx-dock-leave' : ''}`}>
      {open && (
        <div className="dshpx-dock-pop">
          {batches.map(b => (
            <UploadPanel key={b.slug} t={t} b={b} header />
          ))}
          {orphans.map(u => {
            const key = u.slug + '/' + u.name
            const done = Math.min(u.got * u.chunk, u.total)
            const sp = speeds[key] ?? 0
            return (
              <div key={key} className="dshpx-up">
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
          })}
        </div>
      )}
      <button className={`dshpx-dock-chip${failed && !active ? ' dshpx-dock-bad' : ''}${finished ? ' dshpx-dock-ok' : ''}`} onClick={() => setOpen(o => !o)}>
        {active && <span className="dshpx-dock-spin" />}
        {finished && <CheckIcon size={15} />}
        <span>{label}</span>
        {!finished && <span className="dshpx-dock-mini"><i style={{ width: pct + '%' }} /></span>}
      </button>
    </div>
  )
}
