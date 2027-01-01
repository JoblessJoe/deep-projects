import type { ReactNode } from 'react'
import { IconFolderOpenRegular as OpenIcon, IconGoalOutlineRegular as ProjectIcon, IconListPenOutlineRegular as InstructionsIcon, IconPaperclipOutlineRegular as PaperclipIcon, IconThinkOutlineRegular as MemoryIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { SideRow } from '../components/SideRow.js'
import { sharingEnabled } from '../state/sharing.js'
import type { ProjectDetail, SideModal, Translate } from '../types.js'

type SideRowsProps = { t: Translate; detail: ProjectDetail; memoryCount: number; onOpen: (modal: SideModal) => void }

/** Right column: goal, instructions, knowledge, memory (and sharing) rows that open modals. */
export function ProjectSideRows({ t, detail, memoryCount, onOpen }: SideRowsProps): ReactNode {
  return (
    <aside className="dshpx-proj-side">
      <SideRow icon={<ProjectIcon size={16} />} label={t('goal.title')} meta={detail.goal ? '' : t('page.notSet')} action={t('memory.edit')} onClick={() => onOpen('edit')} />
      <SideRow icon={<InstructionsIcon size={16} />} label={t('page.instructions')} action={t('memory.edit')} onClick={() => onOpen('instructions')} />
      <SideRow icon={<PaperclipIcon size={16} />} label={t('page.knowledge')} meta={t('page.files').replace('{n}', String(detail.knowledge.length))} action={t('note.add')} onClick={() => onOpen('knowledge')} />
      <SideRow icon={<MemoryIcon size={16} />} label={t('memory.title')} meta={memoryCount ? String(memoryCount) : ''} action={t('page.view')} onClick={() => onOpen('memory')} />
      {sharingEnabled && <SideRow icon={<OpenIcon size={16} />} label={t('share.title')} action={t('share.manage')} onClick={() => onOpen('share')} />}
      {detail.goal && <p className="dshpx-side-goal">{detail.goal}</p>}
      {detail.path && <p className="dshpx-path">{detail.path}</p>}
    </aside>
  )
}
