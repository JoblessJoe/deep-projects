import type { ReactNode } from 'react'
import { IconDeliverDocRegular as DocIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { formatBytes } from '../format/formatBytes.js'
import type { ProjectDetail, Translate } from '../types.js'

/** Read-only cards of a shared project: instructions, memory lines and knowledge file names. */
export function SharedProjectSections({ t, detail, lines }: { t: Translate; detail: ProjectDetail; lines: string[] }): ReactNode {
  return (
    <>
      <section className="dshpx-card">
        <h2 className="dshpx-h2">{t('section.instructions')}</h2>
        {detail.instructions ? <p className="dshpx-side-goal" style={{ margin: 0 }}>{detail.instructions}</p> : <p className="dshpx-muted">{t('page.notSet')}</p>}
      </section>
      <section className="dshpx-card">
        <h2 className="dshpx-h2">{t('memory.title')}</h2>
        {lines.length === 0 ? <p className="dshpx-muted">{t('note.empty')}</p> : (
          <ul className="dshpx-notes">
            {lines.map((l, i) => {
              const h = /^(#{1,6})\s+(.*)$/.exec(l)
              return h ? <li key={i} className={`dshpx-note-h dshpx-note-h${Math.min(h[1].length, 4)}`}>{h[2]}</li>
                : <li key={i} className="dshpx-note">{l.replace(/^[-*]\s+/, '')}</li>
            })}
          </ul>
        )}
      </section>
      <section className="dshpx-card">
        <h2 className="dshpx-h2">{t('section.knowledge')}</h2>
        {detail.knowledge.length === 0 ? <p className="dshpx-muted">{t('page.files').replace('{n}', '0')}</p> : (
          <ul className="dshpx-files">
            {detail.knowledge.map(f => (
              <li key={f.name} className="dshpx-file">
                <DocIcon size={15} />
                <span className="dshpx-file-name" title={f.name}>{f.dir ? f.name + '/' : f.name}</span>
                <span className="dshpx-file-size">{formatBytes(f.size)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
