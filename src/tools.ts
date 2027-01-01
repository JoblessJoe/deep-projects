// The agent-facing tools.
import { dirname, join, resolve } from 'node:path'
import { realpath } from 'node:fs/promises'
import {
  searchKnowledge, listProjects, getProject, createProject, deleteProject,
  setStarred, setArchived, setInstructions, renameProject, importKnowledge,
  appendNote, readNotes, setNotes, setGoal, INSTRUCTIONS_MAX, instructionsTooLarge, GOAL_MAX, NAME_MAX, DESCRIPTION_MAX,
} from './projects/index.js'
import { userRoot, chatsInProject } from './scope.js'
import { auditTool } from './audit.js'
import { sharingOn, userOfRoot, resolveShared, sharedWithMe, ReadOnlyError } from './share.js'

/** The nine agent-facing tools, bound to a projects root. */
export function buildTools(rootArg: string | (() => string | null), liveCwds: () => string[] = () => []): Array<{
  name: string; description: string; parameters: Record<string, unknown>
  output: { schema: Record<string, unknown>; render: (args: unknown, value: unknown) => Array<{ type: string; text: string }> }
  execute: (args: any) => Promise<unknown>
}> {
  // A null root (per-user scoping on, chat outside the user root) must refuse,
  // never touch the shared root.
  const R = (): string => {
    const r = typeof rootArg === 'function' ? rootArg() : rootArg
    if (r === null) throw new Error('no projects access for this chat (outside the per-user projects scope)')
    return r
  }
  // Read tools accept `owner:slug` for a project shared with this chat's user (member role checked
  // on every call); everything else is refused for such a slug in the wrapper below.
  const target = async (ref: string): Promise<{ root: string; slug: string }> =>
    ref.includes(':') && sharingOn() ? resolveShared(userOfRoot(R()), ref) : { root: R(), slug: ref }
  const READ_SHARED = new Set(['projects_read', 'projects_search_knowledge'])
  const render = (_args: unknown, value: unknown) => [{ type: 'text', text: JSON.stringify(value) }]
  const recordSchema = {
    type: 'object',
    properties: {
      slug: { type: 'string' },
      name: { type: 'string' },
      description: { type: 'string' },
      starred: { type: 'boolean' },
      archived: { type: 'boolean' },
      createdAt: { type: 'string' },
    },
    required: ['slug', 'name', 'createdAt'],
  }
  const tools: ReturnType<typeof buildTools> = [
    {
      name: 'projects_list',
      description: 'List projects: named workspaces (each with AGENTS.md instructions and a knowledge/ folder) that group related chats. Returns slug, name, description, star state, and archived flag (archived projects are hidden from the UI but still listed here).',
      parameters: { type: 'object', properties: {} },
      output: {
        schema: {
          type: 'object',
          properties: { projects: { type: 'array', items: recordSchema } },
          required: ['projects'],
        },
        render,
      },
      execute: async () => {
        const me = sharingOn() ? userOfRoot(R()) : null
        return { projects: await listProjects(R()), ...(me ? { shared: await sharedWithMe(me) } : {}) }
      },
    },
    {
      name: 'projects_create',
      description: 'Create a new dsh-project workspace (folder + AGENTS.md + knowledge/). Use when the user asks to start a project or to group work under a name.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Display name (1-60 chars).' },
          description: { type: 'string', description: 'Optional one-line description.' },
        },
        required: ['name'],
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            ok: { type: 'boolean' },
            project: recordSchema,
            path: { type: 'string' },
          },
          required: ['ok', 'project', 'path'],
        },
        render,
      },
      execute: async (args: { name: string; description?: string }) => {
        const project = await createProject(R(), args.name, args.description ?? '')
        auditTool(R(), 'create', project.slug, { name: project.name })
        return { ok: true, project, path: join(R(), project.slug) }
      },
    },
    {
      name: 'projects_read',
      description: 'Read a dsh-project: goal, custom instructions (AGENTS.md), project memory, and the list of knowledge files.',
      parameters: {
        type: 'object',
        properties: { slug: { type: 'string', description: 'Project slug from projects_list.' } },
        required: ['slug'],
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            slug: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string' },
            starred: { type: 'boolean' },
            createdAt: { type: 'string' },
            instructions: { type: 'string' },
            goal: { type: 'string' },
            memory: { type: 'string' },
            knowledge: {
              type: 'array',
              items: {
                type: 'object',
                properties: { name: { type: 'string' }, size: { type: 'number' }, mtime: { type: 'number' } },
                required: ['name', 'size', 'mtime'],
              },
            },
          },
          required: ['slug', 'name', 'createdAt', 'instructions', 'knowledge'],
        },
        render,
      },
      execute: async (args: { slug: string }) => {
        const t = await target(args.slug)
        const project = await getProject(t.root, t.slug)
        if (!project) throw new Error('no such project: ' + args.slug)
        return { ...project, memory: await readNotes(t.root, t.slug) }
      },
    },
    {
      name: 'projects_update',
      description: "Change a dsh-project's settings: name, description, goal, custom instructions (replaces AGENTS.md), pinned, and/or archived state. Pass only the fields to change. For memories use projects_add_note / projects_set_memory instead.",
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug from projects_list.' },
          name: { type: 'string', description: 'New display name (1-60 chars).' },
          description: { type: 'string', description: 'New one-line description (empty clears it).' },
          goal: { type: 'string', description: 'What the project is for / what done looks like (empty clears it). Shown to every chat in the project.' },
          instructions: { type: 'string', description: 'Full new AGENTS.md content (replaces it; max 32 KB; read it with projects_read first). The old version is kept in .history/.' },
          pinned: { type: 'boolean', description: 'Pin to (true) or unpin from (false) the sidebar.' },
          archived: { type: 'boolean', description: 'Archive (true: hidden from lists, files kept) or restore (false).' },
        },
        required: ['slug'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' }, changed: { type: 'array', items: { type: 'string' } } },
          required: ['ok', 'changed'],
        },
        render,
      },
      execute: async (args: { slug: string; name?: string; description?: string; goal?: string; instructions?: string; pinned?: boolean; archived?: boolean }) => {
        // validate everything before changing anything (no half-applied update)
        if (!(await listProjects(R())).some(r => r.slug === args.slug)) throw new Error('no such project: ' + args.slug)
        if (args.name !== undefined && (typeof args.name !== 'string' || !args.name.trim() || args.name.trim().length > NAME_MAX)) throw new Error(`name must be 1-${NAME_MAX} chars`)
        if (args.description !== undefined && (typeof args.description !== 'string' || args.description.trim().length > DESCRIPTION_MAX)) throw new Error(`description too long (max ${DESCRIPTION_MAX})`)
        if (args.goal !== undefined && (typeof args.goal !== 'string' || args.goal.trim().length > GOAL_MAX)) throw new Error(`goal too long (max ${GOAL_MAX} chars)`)
        if (args.instructions !== undefined && (typeof args.instructions !== 'string' || args.instructions.length > INSTRUCTIONS_MAX)) throw new Error(instructionsTooLarge())
        const changed: string[] = []
        if (args.name !== undefined || args.description !== undefined) {
          await renameProject(R(), args.slug, { name: args.name, description: args.description })
          if (args.name !== undefined) changed.push('name')
          if (args.description !== undefined) changed.push('description')
        }
        if (args.goal !== undefined) {
          await setGoal(R(), args.slug, args.goal)
          changed.push('goal')
        }
        if (args.instructions !== undefined) {
          await setInstructions(R(), args.slug, args.instructions)
          changed.push('instructions')
        }
        if (args.pinned !== undefined) {
          if (!(await setStarred(R(), args.slug, args.pinned))) throw new Error('no such project: ' + args.slug)
          changed.push('pinned')
        }
        if (args.archived !== undefined) {
          if (!(await setArchived(R(), args.slug, args.archived))) throw new Error('no such project: ' + args.slug)
          changed.push('archived')
        }
        for (const a of new Set(changed.map((c) => ({ name: 'rename', description: 'rename', pinned: 'star', archived: 'archive' } as Record<string, string>)[c] ?? c))) auditTool(R(), a, args.slug)
        return { ok: true, changed }
      },
    },
    {
      name: 'projects_search_knowledge',
      description: "Search a project's knowledge documents (md, txt, html, PDF) and return the best matching passages with file names. Use this first for questions about uploaded docs/lecture slides. Large data files (csv, json, xlsx...) are not searched: analyse those with code (python/duckdb) straight from <project>/knowledge/.",
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug.' },
          query: { type: 'string', description: 'Keywords to look for.' },
          limit: { type: 'number', description: 'Max passages (default 5).' },
        },
        required: ['slug', 'query'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' }, hits: { type: 'array' }, skipped: { type: 'array' } },
          required: ['ok', 'hits'],
        },
        render,
      },
      execute: async (args: { slug: string; query: string; limit?: number }) => {
        const t = await target(args.slug)
        const r = await searchKnowledge(t.root, t.slug, args.query, args.limit ?? 5)
        return { ok: true, ...r }
      },
    },
    {
      name: 'projects_add_knowledge',
      description: 'Copy an existing file (or directory) from disk into a project\'s knowledge/ folder so future chats in that workspace can read it.',
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug.' },
          source: { type: 'string', description: 'Absolute path of the file or directory to copy.' },
        },
        required: ['slug', 'source'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' }, name: { type: 'string' } },
          required: ['ok', 'name'],
        },
        render,
      },
      execute: async (args: { slug: string; source: string }) => {
        // Scoped: the tool runs with server rights, so only the user's own tree may be copied.
        if (userRoot() !== '') {
          // real paths: a symlinked parent dir must not lead out of the user's tree
          const own = (await realpath(dirname(R())).catch(() => dirname(R()))) + '/'
          const real = await realpath(resolve(args.source)).catch(() => { throw new Error('source not found') })
          if (!real.startsWith(own)) throw new Error('source must be inside your own folder')
          args = { ...args, source: real }
        }
        const name = await importKnowledge(R(), args.slug, args.source)
        auditTool(R(), 'knowledge-import', args.slug, { name })
        return { ok: true, name }
      },
    },
    {
      name: 'projects_add_note',
      description: "Add one memory to a project's memory (AGENTS.local.md, auto-loaded into every chat in that project). Use proactively whenever you learn a lasting fact, decision, or user preference about the project. Don't add duplicates; use projects_set_memory to fix stale ones.",
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug from projects_list.' },
          text: { type: 'string', description: 'The memory (one line, max 2000 chars).' },
        },
        required: ['slug', 'text'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' }, notes: { type: 'string' } },
          required: ['ok', 'notes'],
        },
        render,
      },
      execute: async (args: { slug: string; text: string }) => {
        const notes = await appendNote(R(), args.slug, args.text, 'agent')
        auditTool(R(), 'note', args.slug, { size: args.text.length })
        return { ok: true, notes }
      },
    },
    {
      name: 'projects_set_memory',
      description: "Replace a project's whole memory list (AGENTS.local.md body; the header is kept). Use to correct, merge, or remove wrong or outdated memories. Pass every bullet you want to keep, one '- ' line each. Returns the saved memory.",
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug from projects_list.' },
          text: { type: 'string', description: "Full new memory body: markdown bullets, one per line (max 20000 chars). Empty clears it." },
        },
        required: ['slug', 'text'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' }, notes: { type: 'string' } },
          required: ['ok', 'notes'],
        },
        render,
      },
      execute: async (args: { slug: string; text: string }) => {
        const notes = await setNotes(R(), args.slug, args.text)
        auditTool(R(), 'memory-set', args.slug, { size: args.text.length })
        return { ok: true, notes }
      },
    },
    {
      name: 'projects_delete',
      description: 'Delete a dsh-project: removes its folder (instructions, knowledge files) and metadata. Existing sessions are kept. IRREVERSIBLE: only call after the user explicitly asked to delete this project; refuses while any chat is working inside it.',
      parameters: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Project slug to delete.' },
          confirm: { type: 'boolean', description: 'Must be true: the user explicitly asked to delete this project.' },
        },
        required: ['slug', 'confirm'],
      },
      output: {
        schema: {
          type: 'object',
          properties: { ok: { type: 'boolean' } },
          required: ['ok'],
        },
        render,
      },
      execute: async (args: { slug: string; confirm?: boolean }) => {
        if (args.confirm !== true) throw new Error('refused: confirm must be true, and only after the user explicitly asked to delete this project. Ask the user first.')
        const n = chatsInProject(liveCwds(), R(), args.slug)
        if (n > 0) throw new Error(`refused: ${n} chat(s) are working inside this project (possibly this one). Ask the user to delete it from the projects UI instead.`)
        await deleteProject(R(), args.slug)
        auditTool(R(), 'delete', args.slug)
        return { ok: true }
      },
    },
  ]
  // Single choke point: a mutating tool never acts on a shared (`owner:slug`) project.
  for (const t of tools) {
    if (READ_SHARED.has(t.name)) continue
    const run = t.execute
    t.execute = async (args: any) => {
      if (typeof args?.slug === 'string' && args.slug.includes(':')) throw new ReadOnlyError()
      return run(args)
    }
  }
  return tools
}
