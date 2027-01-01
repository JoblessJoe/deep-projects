export type AgentTool = {
  name: string
  description: string
  parameters: Record<string, unknown>
  output: { schema: Record<string, unknown>; render: (args: unknown, value: unknown) => Array<{ type: string; text: string }> }
  execute: (args: any) => Promise<unknown>
}

/** What every tool needs: the projects root of this chat, shared-project lookup, live chat directories. */
export type ToolContext = {
  /** Projects root for this chat. Throws when the chat is outside the per-user scope. */
  root: () => string
  /** Root and slug a tool argument refers to (resolves `owner:slug` shared projects). */
  target: (ref: string) => Promise<{ root: string; slug: string }>
  liveCwds: () => string[]
}
