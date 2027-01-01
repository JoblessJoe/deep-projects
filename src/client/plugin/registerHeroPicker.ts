import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { HeroPickerChip } from '../hero/HeroPickerChip.js'
import { wrapComposerBar } from '../hero/wrapComposerBar.js'
import { wrapStockSlot } from '../hero/wrapStockSlot.js'
import { wrapWorkspacePicker } from '../hero/wrapWorkspacePicker.js'

/** New-chat hero: one picker for dsh workspaces and projects, plus the usable project chat input. */
export function registerHeroPicker(ctx: ClientContext): void {
  ctx.effect(() => {
    ctx.slots.inject('conversation.hero.options', () =>
      ctx.slots.register({ name: 'conversation.hero.options', id: 'deep-projects.picker', locale: 'projects' } as any, HeroPickerChip as any),
    )
  }, 'deep-projects: hero picker chip')
  ctx.effect(() => wrapStockSlot(ctx, 'conversation.hero.workspace', wrapWorkspacePicker), 'deep-projects: hero picker menu')
  ctx.effect(() => wrapStockSlot(ctx, 'conversation.composer.bar', wrapComposerBar), 'deep-projects: project chat input')
}
