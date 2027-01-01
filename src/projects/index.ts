// Pure filesystem + state core for deep-projects. No dsh/ctx imports —
// testable standalone and swappable behind the route layer.
//
// Layout (disk is truth; .projects.json is a cache, reconciled on every read):
//   <root>/<slug>/
//     AGENTS.md        — project instructions (auto-loaded by the agent natively)
//     README.md        — optional description
//     AGENTS.local.md  — project memory (bullets; auto-loaded, kept current by agents)
//     knowledge/       — user knowledge files
//   <root>/.projects.json  — cache: [{slug, name, description, starred, createdAt}]

export type {
  ChatAssignment, CreateResult, KnowledgeFile, ProjectDetail, ProjectRecord, ProjectsState,
} from './types.js'
export {
  DESCRIPTION_MAX, GOAL_MAX, INSTRUCTIONS_MAX, MEMORY_HEADER, NAME_MAX, instructionsTooLarge,
} from './constants.js'
export { isValidSlug, slugify } from './slug.js'
export { withRootLock } from './rootLock.js'
export { snapshotFile } from './fileHistory.js'
export { listProjects, loadState } from './projectState.js'
export { listChatProjects, pruneChatProjects, setChatProject } from './chatAssignments.js'
export { appendNote, readGoal, readNotes, setGoal, setNotes } from './projectMemory.js'
export { getProject } from './projectDetail.js'
export { createProject } from './createProject.js'
export { deleteProject } from './deleteProject.js'
export { renameProject, setArchived, setInstructions, setStarred } from './projectSettings.js'
export {
  assertInsideKnowledge, deleteKnowledge, importKnowledge, validKnowledgeName,
} from './knowledgeFiles.js'
export { searchKnowledge } from './knowledgeSearch.js'
export type { SearchHit } from './knowledgeSearch.js'
export { gcRoot, gcRootLazy } from './garbageCollection.js'
