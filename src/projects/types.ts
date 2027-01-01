export type ProjectRecord = {
  slug: string
  name: string
  description?: string
  starred?: boolean
  archived?: boolean
  createdAt: string
}

/** Which project a chat belongs to, as recorded by an explicit move. */
export type ChatAssignment = { sessionId: string; slug: string | null; at: string }

export type ProjectsState = {
  /** Version marker: an array at the top level is the legacy record-list shape. */
  version?: number
  records: ProjectRecord[]
  assignments: ChatAssignment[]
}

export type KnowledgeFile = { name: string; size: number; mtime: number; dir?: boolean }

export type ProjectDetail = ProjectRecord & {
  instructions: string
  knowledge: KnowledgeFile[]
  goal: string
}

export type CreateResult = { slug: string; name: string; description: string; createdAt: string }
