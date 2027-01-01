import type { ReactNode } from 'react'
import { IconSendOutlineRegular as SendIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { ModelPicker } from '../composer/ModelPicker.js'
import type { ProjectDetail, Translate } from '../types.js'

type ComposerProps = {
  t: Translate
  detail: ProjectDetail
  text: string
  onTextChange: (text: string) => void
  sending: boolean
  sendFailed: boolean
  draftId: string | null
  onSend: () => void
}

/** Message box that starts a chat in the project right away, with the draft session's model picker. */
export function ProjectComposer({ t, detail, text, onTextChange, sending, sendFailed, draftId, onSend }: ComposerProps): ReactNode {
  return (
    <div className="dshpx-composer">
      <textarea
        value={text} rows={2} disabled={sending || !detail.path} autoFocus
        placeholder={t('page.composer').replace('{name}', detail.name)}
        onChange={(e) => onTextChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onSend() } }}
      />
      <div className="dshpx-composer-foot">
        {draftId && <ModelPicker sessionId={draftId} />}
        {sendFailed && <span className="dshpx-err">{t('page.sendFailed')}</span>}
        <button type="button" className="dshpx-send" title={t('page.send')} aria-label={t('page.send')} disabled={!text.trim() || sending} onClick={() => onSend()}>
          <SendIcon size={16} />
        </button>
      </div>
    </div>
  )
}
