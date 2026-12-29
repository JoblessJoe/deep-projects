// Worker entry: one search job per worker (crash isolation), result via postMessage.
import { parentPort, workerData } from 'node:worker_threads'
import { search } from './search.js'

const { root, slug, query, limit } = workerData
// test hook: simulate a worker crash
if (process.env.DSH_SEARCH_TEST_CRASH === '1') process.exit(3)
search(root, slug, query, limit).then(
  r => parentPort!.postMessage({ ok: true, r }),
  e => parentPort!.postMessage({ ok: false, error: (e as Error).message }),
)
