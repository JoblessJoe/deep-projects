import { createHmac, timingSafeEqual } from 'node:crypto'
import { InvalidUserError } from './InvalidUserError.js'
import { USER_NAME_RE, userProjectsRoot, userRoot } from './userRoots.js'

/** Projects root for one HTTP request. Throws InvalidUserError on a malformed sub-user header. */
export function rootForRequest(request: Request, base: string): string {
  const raw = request.headers.get('x-dshpw-user')
  const name = raw?.trim() ?? ''
  if (userRoot() === '' || raw === null) return base
  if (name === '') throw new InvalidUserError() // present but blank: never the owner root
  // A sub-user header that is not a valid name must never fall back to the shared root.
  if (!USER_NAME_RE.test(name)) throw new InvalidUserError()
  // Optional HMAC check (DSH_PROJECTS_HEADER_SECRET): sig = hex HMAC-SHA256(secret, name+"\n"+unixMinute), +-1 minute.
  const secret = process.env.DSH_PROJECTS_HEADER_SECRET ?? ''
  if (secret !== '') {
    const got = Buffer.from(request.headers.get('x-dshpw-sig')?.trim() ?? '')
    const minute = Math.floor(Date.now() / 60000)
    const good = [minute, minute - 1, minute + 1].some((m) => {
      const want = Buffer.from(createHmac('sha256', secret).update(`${name}\n${m}`).digest('hex'))
      return want.length === got.length && timingSafeEqual(want, got)
    })
    if (!good) throw new InvalidUserError()
  }
  return userProjectsRoot(name)
}
