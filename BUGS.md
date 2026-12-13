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
outside the projects root (e.g. `slug: "../../home/jo"`).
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

## Open weaknesses / improvement plan (not fixed — needs decisions)

### W1. Fragile hooks into dsh internals (architecture, highest value)
Four integrations depend on dsh implementation details and degrade silently
when dsh changes: `mountSidebarSeat` keys on CSS-module class names
(`_regionArea`); `wrapStockSlot` mutates `entry.component` of dsh's slot
entries; `ModelPicker` renders dsh's slot component with guessed props; hero
CSS matches `[class$="_heroWorkspaceRow"]`.
Plan: feature-detect each hook and `console.warn` loudly on miss (cheap,
do first); then propose upstream seats in dsh (a `sidebar.projects` group and
a "chat in external folder" composer flag) so the wraps can be deleted.

### W2. Two global MutationObservers on document.body (performance)
The sidebar seat and the submenu-fit effect each observe *every* DOM mutation
app-wide (subtree: true) and run querySelector + getBoundingClientRect loops
per mutation. Noticeable in large sessions with many chats.
Plan: scope both observers to the sidebar container / menu portal root, and
coalesce with requestAnimationFrame.

### W3. Blank draft sessions accumulate (data hygiene)
`useDraftSession` creates (or reuses) one empty session per project purely to
host the model picker. Blanks are hidden from every list but live on disk
forever. Plan: reuse the *newest* blank regardless of creation order, or ask
dsh for a session-less model picker; consider a cleanup of long-idle blanks.

### W4. Read-modify-write races (correctness)
`appendNote`/`setNotes` are unsynchronized: two agents writing memory at once
lose one write; `createProject` slug choice is TOCTOU. Plan: a tiny promise
mutex keyed by slug in core.ts + retry-on-collision in createProject.

### W5. inProject fallback can mis-claim chats (correctness)
The "survives folder moves" fallback treats any folder outside the root whose
basename equals a slug as that project (project `notes` would claim
`~/notes`). Plan: persist the chat→project mapping (`.projects.json`) instead
of inferring from cwd, or drop the fallback.

### W6. No typecheck gate (tooling)
`tsconfig.json` exists but `@types/react` and the dsh client types aren't
installed and the build (esbuild) never typechecks. Plan: add devDependencies
+ a `typecheck` script, wire into CI before release.

### W7. projects_list tool hides nothing (polish)
The tool returns archived projects; the description doesn't mention them.
Plan: mention `archived` in the description or filter server-side.

### W8. Upload buffers whole file in memory (minor)
`knowledge-upload` reads the full body before checking the 30 MB cap. Fine
for a local GUI; note only.

### W9. Scratch "Chat" project auto-created (transparency)
The first new-chat-picker open silently creates a project named "Chat".
Plan: document in README install section, or create lazily on first pick.
