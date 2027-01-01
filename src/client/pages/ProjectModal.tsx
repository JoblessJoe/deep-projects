import type { ReactNode } from 'react'
import { Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import { EditProject } from '../dialogs/EditProject.js'
import { ShareDialog } from '../dialogs/ShareDialog.js'
import { InstructionsEditor } from '../project/InstructionsEditor.js'
import { KnowledgeFiles } from '../project/KnowledgeFiles.js'
import { Memory } from '../project/Memory.js'
import type { ProjectDetail, SideModal, Translate } from '../types.js'

type ProjectModalProps = {
  t: Translate
  modal: SideModal
  detail: ProjectDetail
  notes: string
  onNotesChange: (notes: string) => void
  onReload: () => void
  onClose: () => void
}

/** The dialog behind a side row: edit, share, instructions, knowledge or memory. */
export function ProjectModal({ t, modal, detail, notes, onNotesChange, onReload, onClose }: ProjectModalProps): ReactNode {
  return (
    <Modal open onClose={() => onClose()} closeLabel={t('delete.close')} className="dshpx-modal" contentClassName="dshpx-root"
      title={modal === 'edit' ? t('menu.edit') : modal === 'share' ? t('share.title') : modal === 'instructions' ? t('section.instructions') : modal === 'knowledge' ? t('section.knowledge') : t('memory.title')}>
      {modal === 'edit' && <EditProject t={t} detail={detail} onDone={() => onClose()} />}
      {modal === 'share' && <ShareDialog t={t} slug={detail.slug} />}
      {modal === 'instructions' && <InstructionsEditor t={t} detail={detail} onChange={onReload} />}
      {modal === 'knowledge' && <KnowledgeFiles t={t} detail={detail} onChange={onReload} />}
      {modal === 'memory' && <Memory t={t} slug={detail.slug} notes={notes} onSaved={onNotesChange} />}
    </Modal>
  )
}
