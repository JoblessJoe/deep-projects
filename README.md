<p align="center">
  <img src="https://raw.githubusercontent.com/JoblessJoe/deep-projects/main/.github/assets/banner.svg" alt="deep-projects: project rooms for the DeepSeek Harness web GUI with a goal, memory, instructions and knowledge" width="100%">
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/deep-projects"><img src="https://img.shields.io/npm/v/deep-projects?color=4d6bfe&label=npm" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/deep-projects"><img src="https://img.shields.io/npm/dm/deep-projects?color=4d6bfe" alt="npm downloads"></a>
  <img src="https://img.shields.io/badge/dependencies-0-4d6bfe" alt="zero runtime dependencies">
  <a href="https://github.com/JoblessJoe/deep-projects/blob/main/LICENSE"><img src="https://img.shields.io/github/license/JoblessJoe/deep-projects?color=4d6bfe" alt="MIT license"></a>
  <a href="https://joblessjoe.com/deep-projects"><img src="https://img.shields.io/badge/website-joblessjoe.com-4d6bfe" alt="project page on joblessjoe.com"></a>
  <a href="https://github.com/topics/dsh-plugin"><img src="https://img.shields.io/badge/topic-dsh--plugin-0b6bcb" alt="dsh-plugin topic"></a>
</p>

A [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh) web GUI plugin that gives every project **its own room**: a goal, custom instructions, project files and a memory your agents keep up to date. Start a chat in the room and the agent already knows the project. You never explain it twice. Think Claude Desktop's Projects, built for dsh and your local models.

```bash
npx @deepseek-ai/dsh plugin --profile web add deep-projects
```

Then restart your dsh web server and reload the tab. **Projects** appears in the sidebar. Full details under [Install](#install).

<p align="center">
  <img src="https://raw.githubusercontent.com/JoblessJoe/deep-projects/main/.github/assets/projects-page.png" alt="The Projects page: a two-column grid of project tiles with pinned projects first, tabs for Your projects and Archived, and a New project button" width="100%">
  <br><sub>All projects as tiles. Pinned first, then by last activity.</sub>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/JoblessJoe/deep-projects/main/.github/assets/project-page.png" alt="A project page: title, a box to start a new chat, the project's recent chats, and rows for goal, instructions, project files and memory on the right" width="100%">
  <br><sub>One page per project: type to start a chat right away, reopen recent chats, edit goal, instructions, knowledge and memory.</sub>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/JoblessJoe/deep-projects/main/.github/assets/sidebar.png" alt="Pinned projects in the dsh sidebar, one expanded to show its chats" width="280">
  &nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/JoblessJoe/deep-projects/main/.github/assets/picker.png" alt="dsh's new chat picker listing pinned projects, all projects and workspaces, with New project and Add workspace entries" width="277">
  <br><sub>Left: pinned projects in the sidebar. Right: one picker for projects and workspaces on dsh's new chat screen.</sub>
</p>

## What's in a room

- **Goal**: what the project is for and what done looks like. Every chat sees it.
- **Memory**: facts, decisions and preferences, one bullet each. You add and edit them; agents add new ones as they learn and fix stale ones. Every chat sees it.
- **Custom instructions**: the project's `AGENTS.md`, edited in place.
- **Project files**: drag and drop docs, folders, zips and big data exports (no size limit). Agents read them from the project folder, analyse them with code, or search them (see below).
- **Chats**: every chat started from the project runs in its folder and shows up under "Recent" on the project page.

## Features

- **Projects page** in the style of Claude Desktop: a grid of project tiles with search, sort, and tabs for active and archived projects. Pinned projects come first.
- **Project page**: type into the box to start a chat in the project right away. Below it, the project's recent chats. On the right, goal, instructions, project files and memory, each opening an editor.
- **Pinned projects in the sidebar**, styled like dsh's own rows. Click to open, or use the arrow to show the project's chats.
- **"…" menus** that match dsh's: open, new chat, edit, pin, archive, delete. Chat rows get dsh's usual chat menu.
- **Move to project** on every chat's "…" menu. The chat's current project has a check mark.
- **Archive**: hide finished projects without deleting anything. Restore any time.
- **One picker for projects and workspaces** on dsh's new chat screen, in place of its workspace chip. Pinned projects first, then all projects, then workspaces, plus "New project" and "Add workspace…".
- **Project tab** in the right sidebar of every chat that belongs to a project, plus a folder button in the chat header.
- **Big, resumable uploads**: files, whole folders or zips (unpacked on arrival). Files go up in 8 MB pieces, several at once, each retried on failure. A broken upload resumes where it stopped. Uploads keep running in the background; a chip at the bottom right shows progress, speed and time left, and opens a menu with per-file bars, cancel and retry.
- **9 agent tools**, so agents can read and maintain projects themselves (see below).
- English and Chinese, light and dark theme, works on narrow screens. No runtime dependencies.

## How it works

Each project is a plain folder:

```text
~/deep-projects/<slug>/
  AGENTS.md         custom instructions
  AGENTS.local.md   goal + memory
  README.md         description
  knowledge/        your project files (folders and unpacked zips included)
  .history/         last 10 versions of AGENTS.md / AGENTS.local.md (restore by copying back)
```

dsh already loads `AGENTS.md` and `AGENTS.local.md` from a chat's working folder. Chats started from a project run in that folder, so the goal, memory and instructions reach the model **natively, with no prompt injection**. Everything is plain markdown: read it, edit it by hand, or commit it to git.

- **Host**: JSON routes under `/api/deep-projects/` on the dsh web server, plus the agent tools. All file access stays inside the projects folder.
- **Client**: one self-contained bundle. It uses dsh's own design tokens, icons and context menus, so it looks native in both themes.

## Agent tools

| Tool | What it does |
| --- | --- |
| `projects_list` | List projects |
| `projects_create` | Create a project |
| `projects_read` | Read goal, instructions, memory and the project file list |
| `projects_update` | Change name, description, goal, instructions, pin or archive state |
| `projects_add_note` | Add one memory |
| `projects_set_memory` | Rewrite the memory list (fix, merge or remove entries) |
| `projects_search_knowledge` | Keyword search (BM25) over the project's md, txt, html and PDF files; returns the best passages with file names |
| `projects_add_knowledge` | Copy a file or folder from disk into the project files |
| `projects_delete` | Delete a project (its chats are kept; needs `confirm`, refused while a chat works inside it) |

The memory file tells agents to keep it current, so they record new facts without being asked.

**Using uploaded files:** project files are not pasted into the prompt. Chats in the project run in its folder, so agents read them with their normal file and shell tools (for example python or duckdb on a big export), or find passages with `projects_search_knowledge`. Search is keyword based, covers md, txt, html and PDFs with a text layer (`pdftotext` is needed for PDFs), and skips data files like csv or json. The index is built in a background thread and updated only for changed files; PDFs whose text exceeds 64 MB are skipped. No embeddings, OCR, pptx or docx yet.

## Install

Into your dsh **web profile** (`web` below is the profile name; use whichever profile backs your web GUI). From a source checkout, use `pnpm dsh` instead of `npx @deepseek-ai/dsh`:

```bash
npx @deepseek-ai/dsh plugin --profile web add deep-projects
```

Restart the dsh web server afterwards (the plugin adds a new profile entry), then reload the browser tab.

Other sources:

```bash
# straight from GitHub
npx @deepseek-ai/dsh plugin --profile web add github:JoblessJoe/deep-projects
# from a local checkout
npx @deepseek-ai/dsh plugin --profile web add file:/path/to/deep-projects
```

**Projects folder**: `~/deep-projects` by default. Set `DSH_PROJECTS_ROOT` in the dsh server's environment to use another folder.

**The "Chat" project**: the first time you open the new-chat picker, the plugin creates one project named `Chat` (folder `~/deep-projects/Chat`). It is the home for chats started without a project — pick it from the picker or delete it like any other project (its folder is then removed; existing chats in it are kept).

**Requirements**: the dsh web GUI, dsh 0.2.2 or newer (`engines.dsh`: `>=0.2.2-rc.1 <0.4.0-0`), Node 20+.

### No dsh patches needed

The plugin works on stock dsh. Three spots have no plugin seat, so it adjusts dsh's own UI from the plugin:

- **Sidebar tree**: mounted between the panel rows and the workspace list. If a dsh update changes the sidebar's layout, pinned projects fall back to plain sidebar rows that open the project.
- **Project chats use dsh's normal new chat screen.** dsh greys out its input for chats outside a workspace; the plugin lifts that for project chats.
- **Workspace chip**: replaced by the combined picker. Picking a workspace and "Add workspace…" still run dsh's own flow.

If a dsh update changes these internals, you get dsh's plain behavior back (plain sidebar rows, a greyed-out input in new project chats).

## Develop

```bash
npm install
npm run build              # lib/index.js (host) + lib/client.js (web)
node scripts/smoke.mjs     # routes + agent tools against a temp folder
DSH_REPO=/path/to/deepseek-harness node scripts/validate-tools.mjs   # dsh's real tool validator
```

## License

MIT

## Per-user projects (optional)

Set `DSH_PROJECTS_USER_ROOT=/srv/users` and put the [dsh-passwords](https://github.com/JoblessJoe/dsh-passwords) fork
(2.7.8-sso.17 or newer) in front of dsh. It sends the sub-user's name in an `x-dshpw-user` header (clients cannot
set it); that user's projects then live in `/srv/users/<name>/projects`, and agent tools follow the chat's folder.
The owner keeps the shared `DSH_PROJECTS_ROOT`. A chat of a sub-user that does not live inside their user root has
no projects access at all (its agent tools refuse instead of touching the shared root). The owner's chats inside the shared `DSH_PROJECTS_ROOT` keep their tools; this relies on the gateway never letting sub-users into that folder. Without the variable
nothing changes.

## Shared projects, read-only (optional)

With per-user projects on, set `DSH_PROJECTS_SHARING=1` (default off) to let an owner share a project with other users **read-only**.

- **Owner:** `POST /api/deep-projects/share?slug=<slug>` with `{"user":"bob","role":"read"}` adds a member; `"role":null` removes them (effective immediately). `GET` lists members. The list lives in `<owner projects>/<slug>/members.json`; deleting that file makes the project private again.
- **Member:** addresses the project as `owner:slug`. Allowed: `detail` and `notes` (GET), `projects_read`, `projects_search_knowledge`, and `projects_list` / `/list` (extra `shared` array). Everything else on a shared project (notes, instructions, uploads, rename, star, archive, delete, share, memory tools, `projects_update`, `projects_add_knowledge`) is refused (403 / tool error). Non-members get 404.
- **Read-only is enforced by this plugin only, not by the operating system.** All users share one OS account, so an agent with shell access can still read or change the owner's files. Treat it as a guard against mistakes, not against hostile users. Chats cannot be started inside someone else's project.
- Web UI: owners get a "Share…" action (project menu and project page) to add or remove members; members see a "Shared with me" section with a read-only project view. Nothing shows when sharing is off. `/list` returns `sharing: true` when it is on.

## Quotas and upload caps (optional)

Limits apply per projects root (per user when scoping is on). `0` = unlimited. Without `DSH_PROJECTS_USER_ROOT` all defaults are off and nothing changes.

| Variable | Default | Meaning |
|---|---|---|
| `DSH_PROJECTS_QUOTA_BYTES` | `0` | max total bytes under a root (knowledge, notes, partial uploads) |
| `DSH_PROJECTS_MAX_PROJECTS` | `0` | max projects per root |
| `DSH_PROJECTS_MAX_FILE_BYTES` | `0` | max single uploaded file |
| `DSH_PROJECTS_MAX_PIECE_BYTES` | `16777216` when scoping is on, else `0` | max upload piece / single request body (client pieces are 8 MB) |

Suggested for scoped installs: 20 GB / 50 / 5 GB. Quota rejections answer HTTP 413
`{ok:false, code:'quotaExceeded', error, limit, used}`; agent tools raise the same message.
A request body or piece over `DSH_PROJECTS_MAX_PIECE_BYTES` answers 400 `badBody`. Zip uploads count their unpacked size.
`/list` returns `usage: {bytes, projects, limits}` (`bytes` is measured only when a byte quota is set).

## Operating multi-user

- **Logs:** `~/.dsh/logs/deep-projects.log` (errors) and one audit file per user, `~/.dsh/logs/deep-projects-audit.<name>.log` (the owner's is `deep-projects-audit.log`; `owner` is not a valid sub-user name). Each line is JSON, one per successful write: `ts, user, via, action, slug, detail` (`user` is `owner` or `sub:<name>`; names and sizes only, never file or memory text). Every file rotates to `.1` at 1 MB on its own, so one user's activity never pushes another's history out.
- **Removing a user:** From a source checkout (the script is not in the npm package): `DSH_PROJECTS_USER_ROOT=/srv/users node scripts/purge-user.mjs <name>` shows size and project count (dry-run). Add `--apply` to move the folder to `<userRoot>/.trash/<name>-<timestamp>`; nothing is deleted.
- **Ownership:** all user data is owned by the OS user running dsh; separation between users is enforced by the plugin, not the file system.
- **Paths:** `/list` and `/detail` return absolute server paths (the client needs them for chat folders).

**Signed header (optional hardening).** Set the same random `DSH_PROJECTS_HEADER_SECRET` in dsh-passwords and in dsh.
The gateway then also sends `x-dshpw-sig` = hex HMAC-SHA256(secret, `<name>\n<unixMinute>`); dsh accepts the current,
previous or next minute and answers 403 to a request with `x-dshpw-user` but a missing or wrong signature, so a local
process hitting dsh's port directly cannot impersonate a user. Rollout: set it on the gateway first, then on dsh
(the other way round, everything 403s). Rollback: unset it on dsh. Unset = header trusted as before.
`node scripts/sign-check.mjs <name>` prints a valid header pair for curl tests.
