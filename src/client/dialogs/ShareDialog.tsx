import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { getJson, postJson } from '../api/hostApi.js'
import { USER_NAME_RE } from '../state/sharing.js'
import type { Translate } from '../types.js'

/** Owner dialog: list members, add by user name, remove. Server enforces; client validates the name shape. */
export function ShareDialog({ t, slug }: { t: Translate; slug: string }): ReactNode {
  const [members, setMembers] = useState<string[] | null>(null)
  const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const path = 'share?slug=' + encodeURIComponent(slug)
  useEffect(() => {
    let live = true
    getJson(path).then(d => { if (!live) return; if (d?.ok) setMembers(d.members.map((m: { user: string }) => m.user)); else setErr(d?.error ?? t('share.failed')) })
      .catch(() => { if (live) setErr(t('share.failed')) })
    return () => { live = false }
  }, [path, t])
  const change = async (user: string, role: 'read' | null) => {
    setBusy(true); setErr(null)
    const d = await postJson(path, { user, role }).catch(() => null)
    setBusy(false)
    if (d?.ok) { setMembers(d.members.map((m: { user: string }) => m.user)); if (role) setName('') }
    else setErr(d?.error ?? t('share.failed'))
  }
  const user = name.trim()
  const valid = USER_NAME_RE.test(user)
  return (
    <div className="dshpx-head dshpx-edit">
      <p className="dshpx-hint">{t('share.hint')}</p>
      <div className="dshpx-label">{t('share.members')}
        {members === null ? <span className="dshpx-muted">{t('loading')}</span> : members.length === 0 ? <span className="dshpx-muted">{t('share.none')}</span> : (
          <ul className="dshpx-files">
            {members.map(u => (
              <li key={u} className="dshpx-file">
                <span className="dshpx-file-name">{u}</span>
                <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" disabled={busy} onClick={() => void change(u, null)}>{t('share.remove')}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <label className="dshpx-label">{t('share.user')}
        <div className="dshpx-input-row">
          <input className="dshpx-input" value={name} maxLength={64} autoFocus onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && valid && !busy) void change(user, 'read') }} />
          <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={!valid || busy} onClick={() => void change(user, 'read')}>{t('share.add')}</button>
        </div>
      </label>
      {user && !valid && <span className="dshpx-err">{t('share.invalid')}</span>}
      {err && <span className="dshpx-err">{err}</span>}
    </div>
  )
}
