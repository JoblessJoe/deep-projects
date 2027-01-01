// Set from every /list response. `sharing` is absent unless the server runs with DSH_PROJECTS_SHARING=1,
// so with sharing off none of the share UI renders.
export let sharingEnabled = false

export function setSharingEnabled(on: boolean): void { sharingEnabled = on }

export const isRef = (s: string | null): s is string => !!s && s.includes(':')

// Same rule as USER_NAME_RE in src/scope.ts.
export const USER_NAME_RE = /^[A-Za-z0-9_@-][A-Za-z0-9_.@-]{0,63}$/
