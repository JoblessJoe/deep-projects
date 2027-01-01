import { en } from './locales.js'

export type Translate = (k: keyof typeof en) => string

// Data shapes (mirror the host routes' JSON)
export interface KnowledgeFile { name: string; size: number; mtime: number; dir?: boolean }

export interface ProjectRow {
  slug: string
  name: string
  description?: string
  starred?: boolean
  archived?: boolean
  createdAt: string
  path?: string
  fileCount?: number
}

/** Read-only project another user shared with me (`ref` = owner:slug). */
export interface SharedRow { ref: string; owner: string; slug: string; name: string; description?: string }

export interface ProjectDetail extends ProjectRow {
  goal?: string
  instructions: string
  knowledge: KnowledgeFile[]
}

/** dsh client SessionSummary (sessions.list byId rows). */
export interface SessionRow {
  id: string
  title?: string
  blank?: boolean
  origin?: 'subagent'
  updatedAt: number
  cwd?: string
  projectionValues?: { workingDirectory?: string | null } | null
}

export type ChatStatus = { running?: boolean; pendingInteraction?: { kind?: string }; completionUnread?: boolean }

export type WorkspaceItem = { workspaceId: string; title: string; sessionIds: readonly string[] }

export type Point = { x: number; y: number }

export type Menus = { open(target: unknown, point: Point): void; close(): void; active: { getSnapshot(): any } }

/** Which dialog the project page has open behind a side row. */
export type SideModal = 'instructions' | 'knowledge' | 'memory' | 'edit' | 'share' | null
