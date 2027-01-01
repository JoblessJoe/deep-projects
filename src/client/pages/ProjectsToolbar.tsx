import type { ReactNode } from 'react'
import { IconChevronsUpDownOutlineRegular as SortIcon, IconSearchOutlineRegular as SearchIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import type { Translate } from '../types.js'

type ToolbarProps = {
  t: Translate
  archived: boolean
  onArchivedChange: (archived: boolean) => void
  filter: string | null
  onFilterChange: (filter: string | null) => void
  byName: boolean
  onToggleSort: () => void
  onCreate: () => void
}

/** Tabs (yours / archived), search box, sort toggle and the "New project" button. */
export function ProjectsToolbar({ t, archived, onArchivedChange, filter, onFilterChange, byName, onToggleSort, onCreate }: ToolbarProps): ReactNode {
  return (
    <div className="dshpx-toolbar">
      <div className="dshpx-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={!archived} className="dshpx-tab" onClick={() => onArchivedChange(false)}>{t('grid.yours')}</button>
        <button type="button" role="tab" aria-selected={archived} className="dshpx-tab" onClick={() => onArchivedChange(true)}>{t('tree.archived')}</button>
      </div>
      <div className="dshpx-toolbar-end">
        {filter !== null && (
          <label className="dshpx-search">
            <SearchIcon size={13} />
            <input autoFocus value={filter} placeholder={t('tree.search')} onChange={(e) => onFilterChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') onFilterChange(null) }} />
          </label>
        )}
        <button type="button" className="dshpx-icon-btn" title={t('tree.search')} aria-pressed={filter !== null} onClick={() => onFilterChange(filter === null ? '' : null)}>
          <SearchIcon size={16} />
        </button>
        <button type="button" className="dshpx-icon-btn" title={byName ? t('grid.sort.name') : t('grid.sort.recent')} onClick={onToggleSort}>
          <SortIcon size={16} />
        </button>
        <button type="button" className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" onClick={onCreate}>{t('create.title')}</button>
      </div>
    </div>
  )
}
