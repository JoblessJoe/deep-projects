import { useEffect, useState } from 'react'
import type { ReactNode, DragEvent } from 'react'
import { IconPlusOutlineRegular as AddIcon, IconTrashOutlineRegular as TrashIcon, IconDeliverDocRegular as DocIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { postJson } from '../api/hostApi.js'
import { formatBytes } from '../format/formatBytes.js'
import type { ProjectDetail, Translate } from '../types.js'
import { UploadPanel } from '../uploads/UploadPanel.js'
import { startUploads } from '../uploads/uploadActions.js'
import { uploadRefreshers, useUploads } from '../uploads/uploadStore.js'

// Knowledge files — drag-or-pick
export function KnowledgeFiles({
  t, detail, onChange,
}: { t: Translate; detail: ProjectDetail; onChange: () => void }): ReactNode {
  const [dragOver, setDragOver] = useState(false)
  type Item = { file: File; path: string }
  const batch = useUploads().find(x => x.slug === detail.slug)
  const busy = false // uploads run in the background store; picking more just joins the batch
  // the background uploader reloads this list whenever a file lands
  useEffect(() => {
    uploadRefreshers.set(detail.slug, onChange)
    return () => { if (uploadRefreshers.get(detail.slug) === onChange) uploadRefreshers.delete(detail.slug) }
  }, [detail.slug, onChange])
  const send = (items: Item[]): void => startUploads(detail.slug, items)

  // picker: files, or a folder (webkitRelativePath keeps the folder structure)
  const upload = (files: FileList | null) =>
    send(Array.from(files ?? []).map(f => ({ file: f, path: (f as any).webkitRelativePath || f.name })))

  // drop: walk dropped folders via the entries API
  const walkEntry = async (entry: any, prefix: string, out: Item[]): Promise<void> => {
    if (entry.isFile) {
      const file: File = await new Promise((res, rej) => entry.file(res, rej))
      out.push({ file, path: prefix + entry.name })
    } else if (entry.isDirectory) {
      const reader = entry.createReader()
      for (;;) { // readEntries returns batches until empty
        const batch: any[] = await new Promise((res, rej) => reader.readEntries(res, rej))
        if (!batch.length) break
        for (const c of batch) await walkEntry(c, prefix + entry.name + '/', out)
      }
    }
  }
  const onDrop = async (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const dt = e.dataTransfer
    if (!dt) return
    const entries = Array.from(dt.items ?? []).map(i => (i as any).webkitGetAsEntry?.()).filter(Boolean)
    const items: Item[] = []
    if (entries.length) for (const en of entries) await walkEntry(en, '', items)
    else for (const f of Array.from(dt.files)) items.push({ file: f, path: f.name })
    void send(items)
  }

  const remove = async (name: string) => {
    await postJson('knowledge-delete?slug=' + encodeURIComponent(detail.slug) + '&name=' + encodeURIComponent(name)).catch(() => {})
    onChange()
  }

  return (
    <section
      className={`dshpx-card${dragOver ? ' dshpx-card-drag' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => void onDrop(e)}
    >
      <div className="dshpx-row-head">
        <h2 className="dshpx-h2">{t('section.knowledge')} {detail.knowledge.length > 0 && <span className="dshpx-count">{detail.knowledge.length}</span>}</h2>
        <label className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" style={{ cursor: 'pointer' }}>
          <AddIcon size={13} /> {t('knowledge.upload')}
          <input
            type="file" multiple style={{ display: 'none' }}
            disabled={busy}
            onChange={(e) => { void upload(e.target.files); e.target.value = '' }}
          />
        </label>
        <label className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" style={{ cursor: 'pointer' }}>
          <AddIcon size={13} /> {t('knowledge.uploadFolder')}
          <input
            type="file" multiple style={{ display: 'none' }} disabled={busy}
            {...({ webkitdirectory: '' } as any)}
            onChange={(e) => { void upload(e.target.files); e.target.value = '' }}
          />
        </label>
      </div>
      <p className="dshpx-hint">{t('knowledge.hint')}</p>
      {batch && <UploadPanel t={t} b={batch} />}
      {detail.knowledge.length === 0 ? (
        <label className="dshpx-drop">
          <DocIcon size={20} />
          {t('knowledge.drop')}
          <input type="file" multiple style={{ display: 'none' }} disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = '' }} />
        </label>
      ) : (
        <ul className="dshpx-files">
          {detail.knowledge.map((f) => (
            <li key={f.name} className="dshpx-file">
              <DocIcon size={15} />
              <span className="dshpx-file-name" title={f.name}>{f.dir ? f.name + '/' : f.name}</span>
              <span className="dshpx-file-size">{formatBytes(f.size)}</span>
              <button className="dshpx-icon-btn dshpx-icon-btn-danger" title={t('knowledge.delete')} onClick={() => void remove(f.name)}>
                <TrashIcon size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
