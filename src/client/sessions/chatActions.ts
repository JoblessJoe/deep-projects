import { appCtx } from '../state/appContext.js'

/** Create a new chat whose cwd is the project folder and open it. */
export async function startProjectChat(cwd: string): Promise<void> {
  const ctx = appCtx
  if (!ctx) return
  try {
    const sessions = ctx.get('sessions') as unknown as { create(opts?: { cwd?: string }): Promise<string> }
    const id = await sessions.create({ cwd })
    const ws = ctx.get('uiWorkspace') as unknown as { openSession(target: string): void }
    ws.openSession(id)
  } catch (e) {
    console.error('deep-projects: could not start project chat', e)
  }
}

export function openChat(id: string): void {
  const ws = appCtx!.get('uiWorkspace') as unknown as { openSession(target: string): void }
  ws.openSession(id)
  appCtx!.layout.selectPanel(null)
}

/** New chat in the project folder, opened, with the first message queued. */
export async function sendProjectChat(cwd: string, text: string, draftId: string | null): Promise<boolean> {
  const sessions = appCtx!.get('sessions') as any
  const id: string = draftId ?? await sessions.create({ cwd })
  openChat(id)
  const r = await sessions.using(id, { source: 'controllerOperation' }, async (ref: any) => {
    const b = await ref.ready
    return b.session.prompt([{ type: 'text', text }], 'queue')
  }).catch(() => null)
  return !!r?.ok
}
