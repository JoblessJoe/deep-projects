import { tokens } from './tokenizer.js'
import type { Hit, IndexEntry } from './searchTypes.js'

/** BM25 over every chunk of every file; best `limit` chunks with a positive score. */
export function rankChunks(files: IndexEntry[], query: string, limit: number): Hit[] {
  const q = [...new Set(tokens(query, true))]
  const all = files.flatMap(f => f.chunks.map(c => ({ file: f.path, c, tf: new Map(c.tf) })))
  const N = all.length || 1
  const avg = all.reduce((a, x) => a + x.c.len, 0) / N || 1
  const idf = new Map(q.map(w => {
    const df = all.filter(x => x.tf.has(w)).length
    return [w, Math.log(1 + (N - df + 0.5) / (df + 0.5))] as const
  }))
  return all.map(x => {
    let score = 0
    for (const w of q) {
      const f = x.tf.get(w) ?? 0
      if (f) score += idf.get(w)! * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * x.c.len / avg))
    }
    return { file: x.file, chunk: x.c.n, score: Math.round(score * 100) / 100, text: x.c.text }
  }).filter(h => h.score > 0).sort((a, b) => b.score - a.score).slice(0, limit)
}
