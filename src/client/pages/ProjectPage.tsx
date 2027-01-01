import { useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { IconUnarchiveOutlineRegular as UnarchiveIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { getJson, postJson } from '../api/hostApi.js'
import { ErrorBox } from '../components/ErrorBox.js'
import { useDraftSession } from '../composer/useDraftSession.js'
import { ProjectBreadcrumbs } from './ProjectBreadcrumbs.js'
import { ProjectComposer } from './ProjectComposer.js'
import { ProjectModal } from './ProjectModal.js'
import { ProjectSideRows } from './ProjectSideRows.js'
import { RecentChats } from './RecentChats.js'
import { sendProjectChat } from '../sessions/chatActions.js'
import { sessionsFor } from '../sessions/sessionRows.js'
import { pendingRequests } from '../state/pendingRequests.js'
import { notifyProjectsChanged, useOnProjectsChanged } from '../state/projectsChanged.js'
import type { ProjectDetail, SessionRow, SideModal, Translate } from '../types.js'

/** Project page: breadcrumb, title, composer, recent chats | side rows. */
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
      <ProjectBreadcrumbs t={t} detail={detail} onTogglePin={() => void togglePin()} />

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
              <ProjectComposer
                t={t} detail={detail} text={text} onTextChange={setText} sending={sending} sendFailed={sendErr}
                draftId={draftId} onSend={() => void send()}
              />

              <RecentChats t={t} chats={chats} />
            </div>

            <ProjectSideRows t={t} detail={detail} memoryCount={memCount} onOpen={setModal} />
          </div>
        )}
      </div>

      {detail && modal && (
        <ProjectModal t={t} modal={modal} detail={detail} notes={notes} onNotesChange={setNotes} onReload={load} onClose={() => setModal(null)} />
      )}
    </>
  )
}
