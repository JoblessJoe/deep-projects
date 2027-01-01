import { setSharingEnabled } from '../state/sharing.js'

// API helpers — slugs/names in query, JSON body where the host expects one
export const apiUrl = (p: string) => '/api/deep-projects/' + p

export async function getJson(path: string): Promise<any> {
  const res = await fetch(apiUrl(path), { headers: { accept: 'application/json' } })
  const d = await res.json()
  if (path === 'list') setSharingEnabled(d?.sharing === true)
  return d
}

export async function postJson(path: string, body?: unknown): Promise<any> {
  const res = await fetch(apiUrl(path), {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return res.json()
}
