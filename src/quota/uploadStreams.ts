import { Transform } from 'node:stream'
import { QuotaError } from './QuotaError.js'
import { checkFileSize, reserve } from './quotaChecks.js'
import { release } from './reservations.js'

/** Pass-through stream for a whole-file/offset upload: enforces the per-file cap (offset + bytes so far)
 *  and grows the reservation when the body is bigger than declared (no/lying content-length). */
export function meterStream(root: string, key: string, base: number, declared: number): Transform {
  let n = 0
  let dead = false
  return new Transform({
    transform(chunk, _enc, cb) {
      n += chunk.length
      try { checkFileSize(base + n) } catch (e) { return cb(e as Error) }
      if (n <= declared) return cb(null, chunk)
      reserve(root, key, n, false, () => !dead).then(() => cb(null, chunk), cb)
    },
    destroy(err, cb) { dead = true; if (err) release(root, key); cb(err) },
  })
}

/** Pass-through stream that fails once more than `max` bytes went by (0 = no cap). */
export function capStream(max: number, what = 'upload'): Transform {
  let n = 0
  return new Transform({
    transform(chunk, _enc, cb) {
      n += chunk.length
      cb(max && n > max ? new QuotaError(`${what} exceeds ${max} bytes`, max, n) : null, chunk)
    },
  })
}
