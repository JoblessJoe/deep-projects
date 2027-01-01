import { createRoot } from 'react-dom/client'
import { appCtx } from '../state/appContext.js'
import type { Translate } from '../types.js'
import { UploadDock } from './UploadDock.js'

export let dockRoot: ReturnType<typeof createRoot> | null = null

export let dockHost: HTMLElement | null = null

export function mountUploadDock(): () => void {
  const t = appCtx!.locale.bind('projects') as Translate
  dockHost = document.body.appendChild(document.createElement('div'))
  dockRoot = createRoot(dockHost)
  dockRoot.render(<UploadDock t={t} />)
  return () => { dockRoot?.unmount(); dockHost?.remove(); dockRoot = null; dockHost = null }
}
