import type { ReactNode } from 'react'
import type { Translate } from '../types.js'

export type ProjectEdit = { name: string; description: string; goal: string }

type EditorProps = {
  t: Translate
  value: ProjectEdit
  error: boolean
  onChange: (value: ProjectEdit) => void
  onSave: () => void
  /** Escape pressed in a field: leave the editor. */
  onEscape: () => void
  /** Cancel button: leave the editor and clear the error. */
  onCancel: () => void
}

/** Inline name / description / goal editor that replaces the project header while editing. */
export function ProjectInlineEditor({ t, value, error, onChange, onSave, onEscape, onCancel }: EditorProps): ReactNode {
  return (
    <div className="dshpx-head dshpx-edit">
      <input className="dshpx-input dshpx-edit-name" value={value.name} maxLength={60} autoFocus aria-label={t('create.name')}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
        onKeyDown={(e) => { if (e.key === 'Enter') onSave(); if (e.key === 'Escape') onEscape() }} />
      <input className="dshpx-input" value={value.description} placeholder={t('create.description.placeholder')} aria-label={t('create.description')}
        onChange={(e) => onChange({ ...value, description: e.target.value })}
        onKeyDown={(e) => { if (e.key === 'Enter') onSave(); if (e.key === 'Escape') onEscape() }} />
      <label className="dshpx-label">{t('goal.title')}
        <textarea className="dshpx-textarea dshpx-goal-input" value={value.goal} placeholder={t('goal.placeholder')} maxLength={2000}
          onChange={(e) => onChange({ ...value, goal: e.target.value })}
          onKeyDown={(e) => { if (e.key === 'Escape') onEscape() }} />
      </label>
      <div className="dshpx-btns">
        {error && <span className="dshpx-err">{t('create.invalid')}</span>}
        <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={onCancel}>{t('create.cancel')}</button>
        <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={!value.name.trim()} onClick={() => onSave()}>{t('instructions.save')}</button>
      </div>
    </div>
  )
}
