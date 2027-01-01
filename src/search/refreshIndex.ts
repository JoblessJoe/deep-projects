import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { listFilesRecursively } from '../files/listFilesRecursively.js'
import { SEARCHABLE_EXTENSIONS } from './documentText.js'
import { indexFile } from './indexFile.js'
import type { IndexEntry, SearchIndex } from './searchTypes.js'

const MAX_FILE_BYTES = 200 * 1024 * 1024

/** Entries of the saved index by file path (empty when missing, corrupt or from an older format). */
async function loadSavedEntries(indexPath: string): Promise<Map<string, IndexEntry>> {
  try {
    const saved = JSON.parse(await readFile(indexPath, 'utf8')) as SearchIndex
    if (saved.v === 4) return new Map(saved.files.map(f => [f.path, f]))
  } catch { /* none / corrupt: rebuild */ }
  return new Map()
}

async function saveIndex(indexDir: string, indexPath: string, files: IndexEntry[], maxIndexBytes: number): Promise<void> {
  await mkdir(indexDir, { recursive: true })
  const data = JSON.stringify({ v: 4, files } satisfies SearchIndex)
  if (Buffer.byteLength(data) > maxIndexBytes) return // over the storage quota: results still come from memory
  const tmp = `${indexPath}.${process.pid}.tmp`
  await writeFile(tmp, data)
  await rename(tmp, indexPath)
}

/** Refresh <slug>/.index/search.v1.json incrementally, return it plus skip info. */
export async function refreshIndex(root: string, slug: string, maxIndexBytes: number) {
  const kdir = join(root, slug, 'knowledge')
  const indexDir = join(root, slug, '.index')
  const indexPath = join(indexDir, 'search.v1.json')
  const old = await loadSavedEntries(indexPath)
  let names: string[] = []
  try { names = await listFilesRecursively(kdir) } catch { /* none */ }
  const files: IndexEntry[] = []
  const skipped: string[] = []
  let reindexed = 0
  for (const f of names) {
    const dot = f.lastIndexOf('.')
    const ext = dot < 0 ? '' : f.slice(dot).toLowerCase()
    if (!SEARCHABLE_EXTENSIONS.has(ext)) { skipped.push(`${f}: not a searchable document (analyse it with code)`); continue }
    const st = await stat(join(kdir, f))
    if (st.size > MAX_FILE_BYTES) { skipped.push(`${f}: larger than 200 MB`); continue }
    let ent = old.get(f)
    // entries that failed (e.g. pdftotext was missing) are retried, not cached forever
    if (!ent || ent.error || ent.size !== st.size || ent.mtimeMs !== st.mtimeMs) {
      ent = await indexFile(kdir, f, st.size, st.mtimeMs); reindexed++
      // checkpoint: a knowledge base too big for one 60 s run still makes progress
      if (reindexed % 10 === 0) { files.push(ent); await saveIndex(indexDir, indexPath, files, maxIndexBytes); files.pop() }
    }
    if (ent.error) skipped.push(`${f}: ${ent.error}`)
    files.push(ent)
  }
  if (reindexed || files.length !== old.size) await saveIndex(indexDir, indexPath, files, maxIndexBytes)
  return { files, skipped, reindexed }
}
