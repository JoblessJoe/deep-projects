/** One-shot asks between views, consumed by the view that handles them:
 *  `edit`/`share` = slug whose dialog should open, `create` = tiles page opens its create form
 *  (set by the new-chat picker's "New project"). */
export const pendingRequests = { edit: null as string | null, share: null as string | null, create: false }
