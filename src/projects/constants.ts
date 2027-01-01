// File names, size limits and templates shared by the project modules.

export const STATE_NAME = '.projects.json'
export const AGENTS_NAME = 'AGENTS.md'
export const KNOWLEDGE_DIR = 'knowledge'

export const DEFAULT_AGENTS = `# Project instructions

Describe the project, its conventions, and anything the agent should always
know when working here.

Read files in knowledge/ when relevant.
`

/** Max size of AGENTS.md written via route or tool (it loads into every chat). Existing larger files still load. */
export const INSTRUCTIONS_MAX = 32 * 1024
export const instructionsTooLarge = (): string =>
  `instructions too large (max ${INSTRUCTIONS_MAX / 1024} KB): move bulk text into knowledge/ files`

// Project memory lives in AGENTS.local.md: the host auto-loads it (as the local
// instruction overlay) into every chat whose cwd is the project, so agents
// always see it. The header tells them to keep it current. notes.md is the
// pre-0.4 location and is migrated on first touch.
export const MEMORY_NAME = 'AGENTS.local.md'
export const LEGACY_NOTES = 'notes.md'
export const MEMORY_MAX = 20_000
export const MEMORY_HEADER = `# Project memory

<!-- deep-projects: loaded into every chat in this project. Agents: the project goal
says what this project is for; keep your work aligned with it and update it with
projects_update when the user changes direction. Keep the memory list current: add
lasting facts, decisions and user preferences with projects_add_note; fix or remove
wrong or stale lines with projects_set_memory. One bullet per memory. -->
`
export const GOAL_OPEN = '## Project goal\n<!-- dsh-projects:goal -->\n'
export const GOAL_CLOSE = '\n<!-- /dsh-projects:goal -->\n'
export const GOAL_MAX = 2000
export const NAME_MAX = 60
export const DESCRIPTION_MAX = 500
