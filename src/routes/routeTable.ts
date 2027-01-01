// Route table: exact path + methods. The fetch registry matches exact paths
// only, so slugs travel as query parameters (slugify keeps them URL-safe).
import { handleActiveUploads } from './handlers/activeUploads.js'
import { handleArchiveProject } from './handlers/archiveProject.js'
import { handleListAssignments, handlePruneAssignments } from './handlers/chatAssignments.js'
import { handleCreateProject } from './handlers/createProject.js'
import { handleDeleteKnowledge } from './handlers/deleteKnowledge.js'
import { handleDeleteProject } from './handlers/deleteProject.js'
import { handleListProjects } from './handlers/listProjects.js'
import { handleMove } from './handlers/moveChat.js'
import { handleProjectDetail } from './handlers/projectDetail.js'
import { handleProjectMembers } from './handlers/projectMembers.js'
import { handleAppendNote, handleProjectNotes } from './handlers/projectNotes.js'
import { handleRenameProject } from './handlers/renameProject.js'
import { handleSetInstructions } from './handlers/setInstructions.js'
import { handleStarProject } from './handlers/starProject.js'
import { handleUploadKnowledge } from './handlers/uploadKnowledge.js'
import type { Deps, Route } from './routeTypes.js'

const API = '/api/deep-projects'

export function routeTable(deps: Deps): Route[] {
  return [
    { path: `${API}/list`, methods: ['GET'], handle: handleListProjects },
    { path: `${API}/create`, methods: ['POST'], handle: handleCreateProject },
    { path: `${API}/detail`, methods: ['GET'], handle: handleProjectDetail },
    { path: `${API}/rename`, methods: ['POST'], handle: handleRenameProject },
    { path: `${API}/star`, methods: ['POST'], handle: handleStarProject },
    { path: `${API}/archive`, methods: ['POST'], handle: handleArchiveProject },
    { path: `${API}/instructions`, methods: ['POST'], handle: handleSetInstructions },
    // Owner-only member list: GET lists, POST {user, role:'read'|null} adds/removes.
    { path: `${API}/share`, methods: ['GET', 'POST'], handle: handleProjectMembers },
    { path: `${API}/delete`, methods: ['POST'], handle: handleDeleteProject(deps) },
    { path: `${API}/uploads`, methods: ['GET'], handle: handleActiveUploads },
    { path: `${API}/knowledge-upload`, methods: ['POST'], handle: handleUploadKnowledge },
    // Project memory (AGENTS.local.md): GET reads, POST replaces the body.
    { path: `${API}/notes`, methods: ['GET', 'POST'], handle: handleProjectNotes },
    { path: `${API}/note`, methods: ['POST'], handle: handleAppendNote },
    { path: `${API}/assignments`, methods: ['GET'], handle: handleListAssignments },
    { path: `${API}/assignments-prune`, methods: ['POST'], handle: handlePruneAssignments },
    { path: `${API}/knowledge-delete`, methods: ['POST'], handle: handleDeleteKnowledge },
    // Chat -> project move: needs dsh ctx, so only when the working-directory service exists.
    // ownRoot: handleMove resolves the (per-user) root itself, after its own chat check.
    ...(deps.workingDirectory ? [{
      path: `${API}/move`, methods: ['POST'], ownRoot: true,
      handle: (request: Request, root: string) => handleMove(deps, request, root),
    }] : []),
  ]
}

/** Routes bound to one root (no ctx, so no /move). Kept for the smoke tests. */
export function buildRoutes(root: string): Route[] {
  return routeTable({ base: root }).map((r) => ({ ...r, handle: (request, r2 = root) => r.handle(request, r2) }))
}
