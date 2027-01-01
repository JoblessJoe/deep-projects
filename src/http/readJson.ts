export class BodyTooLargeError extends Error { constructor() { super('request body too large') } }

/** Read a JSON body of at most `maxBytes` (content-length checked first, then the bytes actually read).
 *  Malformed JSON -> {} (callers validate fields); too big -> BodyTooLargeError (dispatch answers 413). */
export async function readJson(request: Request, maxBytes = 64 * 1024): Promise<any> {
  if (Number(request.headers.get('content-length')) > maxBytes) throw new BodyTooLargeError()
  const reader = request.body?.getReader()
  const chunks: Uint8Array[] = []
  let n = 0
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    n += value.length
    if (n > maxBytes) { void reader.cancel().catch(() => {}); throw new BodyTooLargeError() }
    chunks.push(value)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {} } catch { return {} }
}
