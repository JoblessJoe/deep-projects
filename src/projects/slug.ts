import { createHash } from 'node:crypto'

/** A slug is one path segment: alphanumerics, dashes, underscores, 1-60 chars.
 *  Every exported function that joins a slug into a filesystem path validates
 *  it first: the agent tools take slugs from model output, so a malformed
 *  slug (e.g. "../../etc") must never reach join()/rm()/writeFile(). */
const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/
export function isValidSlug(slug: unknown): slug is string {
  return typeof slug === 'string' && SLUG_RE.test(slug)
}
export function assertSlug(slug: string): void {
  if (!isValidSlug(slug)) throw new Error('invalid slug: ' + JSON.stringify(String(slug).slice(0, 80)))
}

/** URL-safe slug: accents folded (Café -> Cafe), everything else non-alphanumeric becomes '-'.
 *  A name with nothing left (CJK-only, punctuation-only) gets a stable `p-<8 hex of sha1(name)>`. */
export function slugify(name: string): string {
  if (!name.trim()) throw new Error('invalid name')
  const s = name
    .trim()
    .normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return s || 'p-' + createHash('sha1').update(name.trim()).digest('hex').slice(0, 8)
}
