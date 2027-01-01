import type { Context as ClientContext } from '@deepseek-ai/cordis'

// Single captured context, set once in apply(); the panel + icon read from it.
export let appCtx: ClientContext | null = null

export function setAppContext(ctx: ClientContext): void { appCtx = ctx }
