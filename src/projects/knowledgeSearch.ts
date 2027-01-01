// Knowledge search: BM25 over a per-project incremental index
// (<slug>/.index/search.v1.json). Extraction, indexing and scoring live in src/search/
// and run in a worker thread so a big knowledge base never blocks the event loop.
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import { invalidateUsage, limits, rootUsage } from '../quota/index.js'
import { listProjects } from './projectState.js'
import { assertSlug } from './slug.js'

// Data files (csv/json/...) are NOT searched. ponytail: keyword ranking; add embeddings if synonym misses hurt.
export type SearchHit = { file: string; chunk: number; score: number; text: string }

const SEARCH_TIMEOUT_MS = 60_000
const searchQueues = new Map<string, Promise<unknown>>() // one worker job at a time per root

function runSearchWorker(root: string, slug: string, query: string, limit: number, maxIndexBytes: number) {
  return new Promise<{ hits: SearchHit[]; skipped: { count: number; examples: string[] }; reindexed: number }>((res, rej) => {
    const w = new Worker(new URL('./search-worker.js', import.meta.url), { workerData: { root, slug, query, limit, maxIndexBytes }, resourceLimits: { maxOldGenerationSizeMb: 512 } })
    const timer = setTimeout(() => { w.terminate(); rej(new Error('search timed out (index still building? retry shortly)')) }, SEARCH_TIMEOUT_MS)
    const done = (f: () => void) => { clearTimeout(timer); f() }
    w.once('message', m => done(() => { w.terminate(); m.ok ? res(m.r) : rej(new Error(m.error)) }))
    w.once('error', e => done(() => rej(new Error(`search worker failed: ${e.message}`))))
    w.once('exit', c => done(() => rej(new Error(`search worker exited (code ${c})`))))
  })
}

export async function searchKnowledge(
  root: string, slug: string, query: string, limit = 5,
) {
  assertSlug(slug)
  if (!(await listProjects(root)).some(r => r.slug === slug)) throw new Error('no such project')
  if (!/[\p{L}\p{N}]{2,}|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(query)) throw new Error('empty query')
  const prev = searchQueues.get(root) ?? Promise.resolve()
  const job = prev.catch(() => {}).then(async () => {
    // the index counts against the quota: it may grow only into the headroom left (past that it is not saved)
    let cap = Infinity
    if (limits().bytes) {
      const own = (await stat(join(root, slug, '.index', 'search.v1.json')).catch(() => null))?.size ?? 0
      cap = own + Math.max(0, limits().bytes - await rootUsage(root))
    }
    try { return await runSearchWorker(root, slug, query, limit, cap) } finally { invalidateUsage(root) }
  })
  searchQueues.set(root, job.catch(() => {}))
  return job
}
