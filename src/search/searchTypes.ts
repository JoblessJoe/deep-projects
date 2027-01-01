export type Chunk = { n: number; text: string; tf: [string, number][]; len: number }
export type IndexEntry = { path: string; size: number; mtimeMs: number; chunks: Chunk[]; error?: string }
export type SearchIndex = { v: 4; files: IndexEntry[] }
export type Hit = { file: string; chunk: number; score: number; text: string }
export type SearchResult = {
  hits: Hit[]
  skipped: { count: number; examples: string[] }
  reindexed: number
}
