import { useState } from 'react'
import type { ReactNode } from 'react'
import { postJson } from '../api/hostApi.js'
import type { ProjectRow, Translate } from '../types.js'

// Create form (used by the tree head)
export function CreateForm({
  t, onDone, onCancel,
}: { t: Translate; onDone: (p: ProjectRow) => void; onCancel: () => void }): ReactNode {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const d = await postJson('create', { name, description })
      if (d?.ok && d.project) onDone(d.project)
      else setError(t('create.error'))
    } catch {
      setError(t('create.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dshpx-form">
      <label className="dshpx-label">
        {t('create.name')}
        <input
          className="dshpx-input" value={name} maxLength={60} autoFocus
          placeholder={t('create.name.placeholder')}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void submit() }}
        />
      </label>
      <label className="dshpx-label">
        {t('create.description')}
        <input
          className="dshpx-input" value={description}
          placeholder={t('create.description.placeholder')}
          onChange={(e) => setDescription(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void submit() }}
        />
      </label>
      {error && <span className="dshpx-err">{error}</span>}
      <div className="dshpx-btns">
        <button className="dshpx-btn dshpx-btn-primary" disabled={busy || !name.trim()} onClick={() => void submit()}>
          {t('create.submit')}
        </button>
        <button className="dshpx-btn dshpx-btn-ghost" onClick={onCancel}>{t('create.cancel')}</button>
      </div>
    </div>
  )
}
