# BUGS & review log

Review pass 2026-12-13 (post-0.4.13). Fixed items list file:line as found,
what was wrong, the fix, and status. Never delete entries — mark ✅ FIXED.

## Fixed

### B1. Path traversal through agent tools (security) — ✅ FIXED
`src/core.ts` (all slug-taking functions), `src/index.ts` (`buildTools`).
HTTP routes validated the slug (`guard()`), but the eight agent tools passed
model-supplied slugs straight into `join(root, slug)` — `projects_delete`
reached `rm(..., {recursive, force})`, `projects_update` reached
`writeFile`, `projects_add_knowledge`/`knowledge-delete` reached
`mkdir`/`cp`/`rm`. A prompt-injected agent could have read/written/deleted
outside the projects root (e.g. `slug: "../../home/u"`).
Fix: `assertSlug()` (single pattern `^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$`) at the
top of every core function that takes a slug; routes now share the pattern
via `isValidSlug()`. Regression tests: smoke §10.

### B2. rename route misreported errors as 404 — ✅ FIXED
`src/index.ts` `/api/deep-projects/rename`: the catch-all mapped *every*
error to `notFound/404`, including `goal too long` from `setGoal`.
Fix: goal length pre-checked → `400 goalTooLong`.

### B3. instructions route trusted content-length — ✅ FIXED
`src/index.ts` `/api/deep-projects/instructions`: the 512 KB cap only checked
the (optional, client-controlled) `content-length` header.
Fix: re-check the parsed body length.

### B4. changeListeners leak on hot reload — ✅ FIXED
`src/client/index.tsx` `applyInner`: `changeListeners.add(loadTargets)` had
no cleanup, so every plugin reload left one stale listener that kept fetching
the project list and overwriting `moveTargets`.
Fix: wrapped in `ctx.effect` with removal on dispose.

### B5. Unhandled promise rejections — ✅ FIXED
`src/client/index.tsx`: `togglePin` (×2), project `remove`,
`InstructionsEditor.save`, knowledge upload/delete, the two unarchive
buttons, `startProjectChat` — all `await`ed fetch without catch, so a failed
request surfaced as an unhandled rejection (and in `save`, status stuck on
"saving"). Fix: `.catch` on each; failures now degrade quietly or show the
error state.

### B6. Stale project list in header button / info tab — ✅ FIXED
`src/client/index.tsx` `ProjectHeaderButton` + `ProjectInfoBody`: fetched
`/list` once on mount and never again, so creates/moves/deletes/pins elsewhere
didn't show until remount. Fix: subscribe to the change bus.

### B7. useSyncExternalStore resubscribe churn — ✅ FIXED
`src/client/index.tsx` `ChatStatusDot` (rendered once per chat row): inline
subscribe/getSnapshot closures are new identities every render, and React
resubscribes on every identity change. Fix: module-level stable store handles
(`sessionStatusStore`, `sessionListStore`).

### B8. Dead code — ✅ FIXED
`src/client/index.tsx`: `relTime()` never called; removed.

### B9. Personal files untracked — ✅ FIXED
`.claude/` (session handoffs) was untracked in the repo; added to
`.gitignore` so it can never be committed by accident.

### W1. Silent degradation when dsh hooks miss — ✅ FIXED (2026-12-13, weakspot pass)
`src/client/index.tsx`: the sidebar seat (keys on dsh's `_regionArea` class),
the wrapped hero/composer slots, and the model-picker slot all degraded
silently when a dsh update renamed or removed them. Now each warns once in
the console with the slot/class name it looked for. (Upstream seats remain
the real fix — see plan below.)

### W2. Uncoalesced document-wide MutationObservers — ✅ FIXED (2026-12-13, weakspot pass)
The seat observer and the submenu-fit observer each ran their callback on
every DOM mutation app-wide. Both now coalesce to one pass per animation
frame (and cancel pending frames on dispose). Still watching `document.body`
(scoping to a narrower root is fragile against dsh re-renders), but the
per-mutation cost is now one rAF check.

### W3. Blank draft-session pile-up — ✅ FIXED (2026-12-13, weakspot pass)
`useDraftSession` used to snapshot-find-then-create, so two views opening
the same project at once could mint two drafts. It now passes the candidate
blank's id to dsh's own `create({cwd, sessionId})`, which re-validates
blankness under its writer and reuses or mints atomically — at most one
blank draft per project folder.

### W4. Read-modify-write races — ✅ FIXED (2026-12-13, weakspot pass)
`src/core.ts`: a per-root promise lock (`withRootLock`) now serializes every
mutating core operation: memory appends/replaces, goal sets, project create
(slug choice is inside the lock — no more TOCTOU), rename, flags, delete,
and assignment writes. Concurrent agent tools can no longer lose writes.
Regression tests: `scripts/test-core.mjs` (25 concurrent appends, 6
concurrent same-name creates, goal+note race).

### W5. Chat→project matching guessed from folder names — ✅ FIXED (2026-12-13, weakspot pass)
The old `inProject` fallback claimed ANY folder outside the root whose
basename equalled a slug (project `notes` would claim `~/notes`). Replaced
with an explicit move record: the `/move` route now writes a
`{sessionId, slug}` assignment into `.projects.json` (versioned state shape,
legacy arrays migrate on load), a `/assignments` route serves them, and the
client matches chats by record first, cwd prefix second. Deleting a project
clears its assignments. Tested in `test-core.mjs`.

### W7. projects_list tool hid nothing about archived — ✅ FIXED (2026-12-13, weakspot pass)
Tool description and output schema now mention the `archived` flag.

### W9. Silent "Chat" scratch project — ✅ FIXED (2026-12-13, weakspot pass)
README Install section documents the auto-created `Chat` project and how to
remove it.

Review pass 2026-12-28 (per-user scoping, commit 8749a3f; findings doc
`REVIEW-per-user-scoping-2026-12-28.md`). Fixed items list file:line as found,
what was wrong, the fix, and status. Never delete entries — mark ✅ FIXED.

### B10. Agent tools fell back to the shared root for scoped-out chats (security) — ✅ FIXED (2026-12-28)
`src/index.ts` `rootForCwd`: with `DSH_PROJECTS_USER_ROOT` set, a chat whose cwd
was NOT under the user root (e.g. a sub-user opened a normal chat) resolved to
the shared `DSH_PROJECTS_ROOT` — its agent tools would then read/write the
owner's projects. HTTP routes were scoped correctly; only the tool path wasn't.
Fix: `rootForCwd` now returns `null` for any chat outside the user root (and
for a missing cwd), and `buildTools`' root resolver throws when it gets null,
so every scoped-out chat's tools refuse instead of touching shared data.
Regression tests: `scripts/test-scoping.mjs` (27 cases).

### B11. Malformed sub-user header → 500 + stack-trace log spam — ✅ FIXED (2026-12-28)
`src/index.ts` route wrapper: `rootForRequest` threw a plain Error for an
invalid `x-dshpw-user`, landing in the generic catch → 500 + full stack in
`~/.dsh/logs/deep-projects.log`. Fix: dedicated `InvalidUserError`, caught in
the wrapper → clean 403, no log noise. Test: `test-scoping.mjs`.

### B12. Upload dock leaked cross-user progress — ✅ FIXED (2026-12-28)
`src/index.ts` `/api/deep-projects/uploads` returned every active piece upload
to every caller (module-global `activeParts`), so a sub-user could see the
owner's in-flight upload slugs/filenames. Fix: entries carry their `root`; the
route filters to its own (per-user) root.

### B13. User names could start with a dot — ✅ FIXED (2026-12-28)
`src/index.ts` `USER_NAME_RE` allowed a leading `.` (only all-dot strings were
blocked), which would create hidden directories under the user root. Fix:
first char must be `[A-Za-z0-9_@-]`. Tests: `test-scoping.mjs`.

## Open weaknesses / improvement plan (not fixed — needs decisions)

### W1b. Upstream dsh seats (the real fix for W1)
The warnings make breakage visible, but the hooks are still fragile. Plan:
propose upstream (a) a `sidebar.projects` group seat between panel rows and
the workspace list, and (b) a composer flag for "cwd outside any workspace"
so project chats don't need the input-bar wrap. Until then the console
warnings are the canary.

### W6. No typecheck gate (tooling)
`tsconfig.json` exists but `@types/react` and the dsh client types aren't
installed (npm cache is read-only in this environment), and esbuild never
typechecks. Plan: add devDependencies + a `typecheck` script once installable,
wire into CI before release. The client simulation
(`scripts/simulate-client.mjs`, runs in `npm test`) catches import-time and
apply/lifecycle crashes in the meantime.

### W8. Upload buffers whole file in memory (minor)
`knowledge-upload` reads the full body before checking the 30 MB cap. Fine
for a local GUI; note only.

### W10. Assignment records for deleted chats (minor, new) — ✅ FIXED (2026-12-13)
`.projects.json` assignments accumulated for sessions deleted in dsh (no
delete RPC/event exists to hook). Fix: a `POST /assignments-prune` route
takes the client's live session-id list and drops records for the rest; the
client subscribes to the sessions list and prunes (throttled to once a
minute, only when it holds records, skipped while a request is in flight).
Tested in `test-core.mjs` + smoke §11b.

### MU4. State hygiene (races, orphans, leaks) — ✅ FIXED (2026-12-29)
Reads (`listProjects`/`getProject`) no longer persist state (a stale reconcile
could overwrite a concurrent create/rename); only `withRootLock` mutators save.
Adopted folders get `createdAt` from the folder's birthtime/mtime (stable).
`gcRoot` (lazy, ≤1/h/root, from `/list`) removes `.parts-*` older than 7 days
and stale `.index` PDF caches. `rootLocks` entries are deleted when settled.
`pruneChatProjects` ignores an empty list and keeps assignments <24 h old.
`setGoal`/`appendNote`/`setNotes` strip the goal marker strings. Tests in `test-core.mjs`.

## 2026-12-29 — Segment 5 (search index + worker)
`searchKnowledge` no longer re-reads/tokenises every file per query on the main
thread. Per-project incremental index `<slug>/.index/search.v1.json` (size+mtime
keyed), built and scored in a worker (`src/search.ts`, `src/search-worker.ts`,
extra esbuild entry `lib/search-worker.js`), 60 s timeout, one job at a time per
root. Chunks now ~1000 chars with 200 overlap, cut at whitespace. `skipped` is
`{count, examples}`; `pdftotext` maxBuffer 64 MB. Result gains `reindexed`.
Tests: `scripts/test-search.mjs`. ✅ FIXED

## 2026-12-29 — mu-1 refactor (no behaviour change)

src/index.ts split into scope/http/uploads/routes/tools; routes take `handle(request, root)`, root resolved once in `dispatch`; /move is in the route table. Same exports, all tests unchanged.
