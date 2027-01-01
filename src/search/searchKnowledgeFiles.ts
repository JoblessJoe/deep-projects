// Pure search module (no dsh imports): refresh the index, then rank.
// Runs inside searchWorker.ts; also importable from tests.
import { rankChunks } from './rankChunks.js'
import { refreshIndex } from './refreshIndex.js'
import type { SearchResult } from './searchTypes.js'

export async function search(root: string, slug: string, query: string, limit = 5, maxIndexBytes = Infinity): Promise<SearchResult> {
  const { files, skipped, reindexed } = await refreshIndex(root, slug, maxIndexBytes)
  const hits = rankChunks(files, query, limit)
  return { hits, skipped: { count: skipped.length, examples: skipped.slice(0, 3) }, reindexed }
}
