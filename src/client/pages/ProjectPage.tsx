import { useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { IconUnarchiveOutlineRegular as UnarchiveIcon, IconFolderOpenRegular as OpenIcon, IconChevronLeftOutlineRegular as BackIcon, IconSendOutlineRegular as SendIcon, IconListPenOutlineRegular as InstructionsIcon, IconPaperclipOutlineRegular as PaperclipIcon, IconThinkOutlineRegular as MemoryIcon, IconPinFillRegular as PinFillIcon, IconPinOutlineRegular as PinOutlineIcon, IconChevronDownOutlineRegular as ChevronIcon, IconGoalOutlineRegular as ProjectIcon, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import { getJson, postJson } from '../api/hostApi.js'
import { ErrorBox } from '../components/ErrorBox.js'
import { MoreButton } from '../components/MoreButton.js'
import { SideRow } from '../components/SideRow.js'
import { ModelPicker } from '../composer/ModelPicker.js'
import { useDraftSession } from '../composer/useDraftSession.js'
import { EditProject } from '../dialogs/EditProject.js'
import { ShareDialog } from '../dialogs/ShareDialog.js'
import { shortDate } from '../format/shortDate.js'
import { openChatMenu, openProjectMenu } from '../menus/contextMenus.js'
import { InstructionsEditor } from '../project/InstructionsEditor.js'
import { KnowledgeFiles } from '../project/KnowledgeFiles.js'
import { Memory } from '../project/Memory.js'
import { ChatStatusDot } from '../sessions/ChatStatusDot.js'
import { openChat, sendProjectChat } from '../sessions/chatActions.js'
import { sessionTitle, sessionsFor } from '../sessions/sessionRows.js'
import { pendingRequests } from '../state/pendingRequests.js'
import { notifyProjectsChanged, useOnProjectsChanged } from '../state/projectsChanged.js'
import { selectProject } from '../state/selection.js'
import { sharingEnabled } from '../state/sharing.js'
import type { ProjectDetail, SessionRow, Translate } from '../types.js'

// Project page: breadcrumb, title, composer, recent chats | side rows
export type SideModal = 'instructions' | 'knowledge' | 'memory' | 'edit' | 'share' | null

export function ProjectPage({ t, slug, allSessions }: { t: Translate; slug: string; allSessions: SessionRow[] }): ReactNode {
  const [detail, setDetail] = useState<ProjectDetail | null>(null)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<SideModal>(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendErr, setSendErr] = useState(false)
  const draftId = useDraftSession(detail?.path)

  const load = useCallback(() => {
    setError(null)
    Promise.all([
      getJson('detail?slug=' + encodeURIComponent(slug)),
      getJson('notes?slug=' + encodeURIComponent(slug)),
    ])
      .then(([d, n]) => {
        if (d?.ok && d.project) { setDetail(d.project); setNotes(n?.notes ?? '') }
        else setError(t('error.generic'))
      })
      .catch(() => setError(t('error.generic')))
  }, [slug, t])
  useEffect(load, [load])
  useOnProjectsChanged(load)
  // "Edit" from the project "…" menu lands here.
  const checkEdit = useCallback(() => { if (pendingRequests.edit === slug) { pendingRequests.edit = null; setModal('edit') } }, [slug])
  useEffect(checkEdit, [checkEdit])
  useOnProjectsChanged(checkEdit)
  const checkShare = useCallback(() => { if (pendingRequests.share === slug) { pendingRequests.share = null; setModal('share') } }, [slug])
  useEffect(checkShare, [checkShare])
  useOnProjectsChanged(checkShare)

  const send = async () => {
    const body = text.trim()
    if (!body || !detail?.path || sending) return
    setSending(true); setSendErr(false)
    const ok = await sendProjectChat(detail.path, body, draftId).catch(() => false)
    setSending(false)
    if (ok) setText(''); else setSendErr(true)
  }
  const togglePin = async () => {
    if (!detail) return
    await postJson('star?slug=' + encodeURIComponent(detail.slug), { starred: !detail.starred }).catch(() => {})
    notifyProjectsChanged()
  }

  const chats = detail ? sessionsFor(detail, allSessions) : []
  const memCount = notes.split('\n').filter(l => /^\s*[-*]\s+\S/.test(l)).length

  return (
    <>
      <div className="dshpx-crumbs">
        <button type="button" className="dshpx-icon-btn dshpx-back" title={t('detail.back')} aria-label={t('detail.back')} onClick={() => selectProject(null)}><BackIcon size={16} /></button>
        <button type="button" className="dshpx-crumb" onClick={() => selectProject(null)}>{t('tree.title')}</button>
        <span className="dshpx-crumb-sep">/</span>
        {detail && (
          <button type="button" className="dshpx-crumb dshpx-crumb-cur" aria-haspopup="menu" onClick={(e) => openProjectMenu(e, detail)}>
            {detail.name} <ChevronIcon size={14} />
          </button>
        )}
        <span className="dshpx-crumbs-end">
          {detail && !detail.archived && (
            <button type="button" className="dshpx-icon-btn" title={detail.starred ? t('detail.unstar') : t('detail.star')} onClick={() => void togglePin()}>
              {detail.starred ? <PinFillIcon size={16} className="dshpx-pin-on" /> : <PinOutlineIcon size={16} />}
            </button>
          )}
        </span>
      </div>

      <div className="dshpx-page-inner">
        {error && <ErrorBox t={t} message={error} onRetry={load} />}
        {!error && detail === null && <p className="dshpx-muted">{t('loading')}</p>}
        {!error && detail !== null && (
          <div className="dshpx-proj">
            <div className="dshpx-proj-main">
              <h1 className="dshpx-page-title">{detail.name}</h1>
              {detail.description && <p className="dshpx-desc">{detail.description}</p>}
              {detail.archived && (
                <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" type="button" style={{ alignSelf: 'flex-start' }}
                  onClick={async () => { await postJson('archive?slug=' + encodeURIComponent(detail.slug), { archived: false }).catch(() => {}); notifyProjectsChanged() }}>
                  <UnarchiveIcon size={14} /> {t('menu.unarchive')}
                </button>
              )}
              <div className="dshpx-composer">
                <textarea
                  value={text} rows={2} disabled={sending || !detail.path} autoFocus
                  placeholder={t('page.composer').replace('{name}', detail.name)}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send() } }}
                />
                <div className="dshpx-composer-foot">
                  {draftId && <ModelPicker sessionId={draftId} />}
                  {sendErr && <span className="dshpx-err">{t('page.sendFailed')}</span>}
                  <button type="button" className="dshpx-send" title={t('page.send')} aria-label={t('page.send')} disabled={!text.trim() || sending} onClick={() => void send()}>
                    <SendIcon size={16} />
                  </button>
                </div>
              </div>

              <h2 className="dshpx-recent-h">{t('page.recent')}</h2>
              {chats.length === 0 && <p className="dshpx-muted">{t('page.noChats')}</p>}
              <div className="dshpx-recent">
                {chats.map(r => (
                  <div key={r.id} className="dshpx-recent-row" role="button" tabIndex={0}
                    onClick={() => openChat(r.id)} onKeyDown={(e) => { if (e.key === 'Enter') openChat(r.id) }}>
                    <ChatStatusDot sessionId={r.id} />
                    <span className="dshpx-recent-title">{sessionTitle(r, t)}</span>
                    <span className="dshpx-recent-date">{shortDate(r.updatedAt)}</span>
                    <span className="dshpx-recent-more"><MoreButton label={t('menu.more')} onClick={(e) => openChatMenu(e, r.id, sessionTitle(r, t))} /></span>
                  </div>
                ))}
              </div>
            </div>

            <aside className="dshpx-proj-side">
              <SideRow icon={<ProjectIcon size={16} />} label={t('goal.title')} meta={detail.goal ? '' : t('page.notSet')} action={t('memory.edit')} onClick={() => setModal('edit')} />
              <SideRow icon={<InstructionsIcon size={16} />} label={t('page.instructions')} action={t('memory.edit')} onClick={() => setModal('instructions')} />
              <SideRow icon={<PaperclipIcon size={16} />} label={t('page.knowledge')} meta={t('page.files').replace('{n}', String(detail.knowledge.length))} action={t('note.add')} onClick={() => setModal('knowledge')} />
              <SideRow icon={<MemoryIcon size={16} />} label={t('memory.title')} meta={memCount ? String(memCount) : ''} action={t('page.view')} onClick={() => setModal('memory')} />
              {sharingEnabled && <SideRow icon={<OpenIcon size={16} />} label={t('share.title')} action={t('share.manage')} onClick={() => setModal('share')} />}
              {detail.goal && <p className="dshpx-side-goal">{detail.goal}</p>}
              {detail.path && <p className="dshpx-path">{detail.path}</p>}
            </aside>
          </div>
        )}
      </div>

      {detail && modal && (
        <Modal open onClose={() => setModal(null)} closeLabel={t('delete.close')} className="dshpx-modal" contentClassName="dshpx-root"
          title={modal === 'edit' ? t('menu.edit') : modal === 'share' ? t('share.title') : modal === 'instructions' ? t('section.instructions') : modal === 'knowledge' ? t('section.knowledge') : t('memory.title')}>
          {modal === 'edit' && <EditProject t={t} detail={detail} onDone={() => setModal(null)} />}
          {modal === 'share' && <ShareDialog t={t} slug={detail.slug} />}
          {modal === 'instructions' && <InstructionsEditor t={t} detail={detail} onChange={load} />}
          {modal === 'knowledge' && <KnowledgeFiles t={t} detail={detail} onChange={load} />}
          {modal === 'memory' && <Memory t={t} slug={detail.slug} notes={notes} onSaved={setNotes} />}
        </Modal>
      )}
    </>
  )
}
