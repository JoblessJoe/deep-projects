// Worker entry: one search job per worker (crash isolation), result via postMessage.
import { parentPort, workerData } from 'node:worker_threads'
import { search } from './searchKnowledgeFiles.js'

const { root, slug, query, limit, maxIndexBytes } = workerData
search(root, slug, query, limit, maxIndexBytes).then(
  r => parentPort!.postMessage({ ok: true, r }),
  e => parentPort!.postMessage({ ok: false, error: (e as Error).message }),
)
