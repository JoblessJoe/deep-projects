import { createRoot } from 'react-dom/client'
import { Modal, Button } from '@deepseek-ai/dsh-client-ui-primitives'
import { appCtx } from '../state/appContext.js'

/** dsh-style delete confirmation (same Modal + red primary button as dsh's
 *  plugin-uninstall dialog), in its own short-lived React root. */
export function confirmDelete(name: string): Promise<boolean> {
  const t = appCtx!.locale.bind('projects')
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  return new Promise((resolve) => {
    const done = (ok: boolean): void => { root.unmount(); host.remove(); resolve(ok) }
    root.render(
      <Modal
        open
        onClose={() => { done(false) }}
        title={t('delete.title').replace('{name}', name)}
        closeLabel={t('delete.close')}
        description={t('detail.delete.confirm')}
        footer={(
          <>
            <Button variant="outline" onClick={() => { done(false) }}>{t('create.cancel')}</Button>
            <Button variant="primary" className="dshpx-danger-btn" autoFocus onClick={() => { done(true) }}>{t('detail.delete')}</Button>
          </>
        )}
      />,
    )
  })
}
