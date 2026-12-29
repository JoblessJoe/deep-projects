// Pure search module (no dsh imports): extract, chunk, index, score.
// Runs inside src/search-worker.ts; also importable from tests.
import { readdir, readFile, writeFile, rename, mkdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { execFile } from 'node:child_process'

const DOC_EXT = new Set(['.md', '.txt', '.rst', '.tex', '.html', '.htm', '.org', '.pdf'])
const MAX_BYTES = 200 * 1024 * 1024
const MAX_TEXT = 20 * 1024 * 1024 // extracted text indexed per file; the rest is dropped
const PDF_MAX_BUFFER = 64 * 1024 * 1024
const CHUNK = 1000
const OVERLAP = 200

type Chunk = { n: number; text: string; tf: [string, number][]; len: number }
type Entry = { path: string; size: number; mtimeMs: number; chunks: Chunk[]; error?: string }
type Index = { v: 4; files: Entry[] }
export type Hit = { file: string; chunk: number; score: number; text: string }
export type SearchResult = {
  hits: Hit[]
  skipped: { count: number; examples: string[] }
  reindexed: number
}

const CJK_RUN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu
/** Words (CJK stripped), plus per CJK run: single characters and overlapping bigrams when indexing; only bigrams
 *  (or the lone character) for a query, so 日本 matches 日本語 and 猫 matches 猫がいる without unigram noise. */
export const tokens = (s: string, query = false) => {
  const out = s.replace(CJK_RUN, ' ').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []
  for (const run of s.match(CJK_RUN) ?? []) {
    const cs = [...run] // code points, so astral Han characters are not split
    if (!query || cs.length === 1) out.push(...cs)
    for (let i = 0; i + 2 <= cs.length; i++) out.push(cs[i] + cs[i + 1])
  }
  return out
}

async function walk(dir: string, rel = ''): Promise<string[]> {
  const out: string[] = []
  for (const e of await readdir(join(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) out.push(...await walk(dir, r))
    else if (e.isFile()) out.push(r)
  }
  return out
}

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

const pdfText = (src: string) => new Promise<string>((res, rej) =>
  execFile('pdftotext', ['-layout', src, '-'], { maxBuffer: PDF_MAX_BUFFER, timeout: 50_000, killSignal: 'SIGKILL' }, (e, out) =>
    e ? rej(/maxBuffer/.test(e.message) ? new Error('pdf text larger than 64 MB') : e) : res(out)))

async function indexFile(kdir: string, path: string, size: number, mtimeMs: number): Promise<Entry> {
  const ent: Entry = { path, size, mtimeMs, chunks: [] }
  try {
    const src = join(kdir, path)
    let text = path.toLowerCase().endsWith('.pdf') ? await pdfText(src) : await readFile(src, 'utf8')
    if (text.length > MAX_TEXT) { text = text.slice(0, MAX_TEXT) }
    ent.chunks = chunkText(text).map((t, n) => {
      const tf = new Map<string, number>()
      const tk = tokens(t)
      for (const w of tk) tf.set(w, (tf.get(w) ?? 0) + 1)
      return { n, text: t, tf: [...tf], len: tk.length }
    })
  } catch (e) { ent.error = `pdftotext/read failed: ${(e as Error).message}` }
  return ent
}

/** Refresh <slug>/.index/search.v1.json incrementally, return it plus skip info. */
async function refresh(root: string, slug: string, maxIndexBytes: number) {
  const kdir = join(root, slug, 'knowledge')
  const idir = join(root, slug, '.index')
  const ipath = join(idir, 'search.v1.json')
  let old = new Map<string, Entry>()
  try {
    const j = JSON.parse(await readFile(ipath, 'utf8')) as Index
    if (j.v === 4) old = new Map(j.files.map(f => [f.path, f]))
  } catch { /* none / corrupt: rebuild */ }
  let names: string[] = []
  try { names = await walk(kdir) } catch { /* none */ }
  const files: Entry[] = []
  const skipped: string[] = []
  let reindexed = 0
  const save = async (): Promise<void> => {
    await mkdir(idir, { recursive: true })
    const data = JSON.stringify({ v: 4, files } satisfies Index)
    if (Buffer.byteLength(data) > maxIndexBytes) return // over the storage quota: results still come from memory
    const tmp = `${ipath}.${process.pid}.tmp`
    await writeFile(tmp, data)
    await rename(tmp, ipath)
  }
  for (const f of names) {
    const dot = f.lastIndexOf('.')
    const ext = dot < 0 ? '' : f.slice(dot).toLowerCase()
    if (!DOC_EXT.has(ext)) { skipped.push(`${f}: not a searchable document (analyse it with code)`); continue }
    const st = await stat(join(kdir, f))
    if (st.size > MAX_BYTES) { skipped.push(`${f}: larger than 200 MB`); continue }
    let ent = old.get(f)
    // entries that failed (e.g. pdftotext was missing) are retried, not cached forever
    if (!ent || ent.error || ent.size !== st.size || ent.mtimeMs !== st.mtimeMs) {
      ent = await indexFile(kdir, f, st.size, st.mtimeMs); reindexed++
      // checkpoint: a knowledge base too big for one 60 s run still makes progress
      if (reindexed % 10 === 0) { files.push(ent); await save(); files.pop() }
    }
    if (ent.error) skipped.push(`${f}: ${ent.error}`)
    files.push(ent)
  }
  if (reindexed || files.length !== old.size) await save()
  return { files, skipped, reindexed }
}

export async function search(root: string, slug: string, query: string, limit = 5, maxIndexBytes = Infinity): Promise<SearchResult> {
  const q = [...new Set(tokens(query, true))]
  const { files, skipped, reindexed } = await refresh(root, slug, maxIndexBytes)
  const all = files.flatMap(f => f.chunks.map(c => ({ file: f.path, c, tf: new Map(c.tf) })))
  const N = all.length || 1
  const avg = all.reduce((a, x) => a + x.c.len, 0) / N || 1
  const idf = new Map(q.map(w => {
    const df = all.filter(x => x.tf.has(w)).length
    return [w, Math.log(1 + (N - df + 0.5) / (df + 0.5))] as const
  }))
  const hits = all.map(x => {
    let score = 0
    for (const w of q) {
      const f = x.tf.get(w) ?? 0
      if (f) score += idf.get(w)! * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * x.c.len / avg))
    }
    return { file: x.file, chunk: x.c.n, score: Math.round(score * 100) / 100, text: x.c.text }
  }).filter(h => h.score > 0).sort((a, b) => b.score - a.score).slice(0, limit)
  return { hits, skipped: { count: skipped.length, examples: skipped.slice(0, 3) }, reindexed }
}
