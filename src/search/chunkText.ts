const CHUNK = 1000
const OVERLAP = 200

/** ~1000-char chunks, 200 overlap, cut at whitespace. */
export function chunkText(text: string): string[] {
  const out: string[] = []
  let i = 0
  while (i < text.length) {
    let end = Math.min(i + CHUNK, text.length)
    if (end < text.length) {
      const ws = text.slice(i + CHUNK - 100, end).search(/\s\S*$/)
      if (ws >= 0) end = i + CHUNK - 100 + ws
    }
    out.push(text.slice(i, end))
    if (end >= text.length) break
    let next = Math.max(end - OVERLAP, i + 1)
    const sp = text.slice(next, end).search(/\s/) // start on a word boundary
    if (sp >= 0) next += sp + 1
    i = next
  }
  return out
}
