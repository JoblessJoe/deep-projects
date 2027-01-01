import { join } from 'node:path'
import { chunkText } from './chunkText.js'
import { readDocumentText } from './documentText.js'
import { tokens } from './tokenizer.js'
import type { IndexEntry } from './searchTypes.js'

/** Read, chunk and term-count one knowledge file. A read failure is recorded in `error`, not thrown. */
export async function indexFile(kdir: string, path: string, size: number, mtimeMs: number): Promise<IndexEntry> {
  const ent: IndexEntry = { path, size, mtimeMs, chunks: [] }
  try {
    const text = await readDocumentText(join(kdir, path), path)
    ent.chunks = chunkText(text).map((t, n) => {
      const tf = new Map<string, number>()
      const tk = tokens(t)
      for (const w of tk) tf.set(w, (tf.get(w) ?? 0) + 1)
      return { n, text: t, tf: [...tf], len: tk.length }
    })
  } catch (e) { ent.error = `pdftotext/read failed: ${(e as Error).message}` }
  return ent
}
