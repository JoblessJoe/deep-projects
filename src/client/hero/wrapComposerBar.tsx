import type { ReactNode } from 'react'
import { workspaceList } from './workspaces.js'
import { projectOfSession } from '../sessions/sessionRows.js'
import { appCtx } from '../state/appContext.js'
import { moveTargets } from '../state/moveTargets.js'
import type { SessionRow } from '../types.js'

/** Wraps dsh's input bar: a blank project chat gets the normal, usable input. */
export function wrapComposerBar(Stock: (p: any) => ReactNode): (p: any) => ReactNode {
  return function DeepProjectsComposerBar(props: any): ReactNode {
    const sid = props.sessionId as string | undefined
    if (props.disabled !== true || props.variant !== 'hero' || !sid || !appCtx) return <Stock {...props} />
    const row = (appCtx.get('sessions') as any)?.list.getSnapshot().byId[sid] as SessionRow | undefined
    if (!projectOfSession(moveTargets, row) || workspaceList()?.items.some(w => w.sessionIds.includes(sid))) return <Stock {...props} />
    const { disabled: _d, workspacePickerOpen: _o, onRequestWorkspace: _r, ...rest } = props
    return <Stock {...rest} placeholder={(appCtx.locale.bind('conversation') as (k: string) => string)('placeholder.hero')} />
  }
}
