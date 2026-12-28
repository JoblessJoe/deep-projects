# Review: per-user project scoping (commit 8749a3f, v0.5.0) — 2026-12-28

Review-only pass. No code changed. Scope: the two guarantees you asked for —
(a) invisible + safe for everyone who doesn't set `DSH_PROJECTS_USER_ROOT`,
(b) actually works for people who do — plus publish-readiness.

## Guarantee (a): no-op for unscoped users — ✅ HOLDS

- `userRoot()` returns `''` when the env var is unset/empty → `rootForRequest` and
  `rootForCwd` both return `base` (the shared root) on every path. No behavior change.
- `buildTools` accepts `string | (() => string)`; `apply()` passes a closure that
  resolves to `base` in the unscoped case. `scripts/smoke.mjs:153` and
  `scripts/validate-tools.mjs:16` still call `buildTools(root)` with a plain string —
  backwards compatible.
- Routes are rebuilt per request but resolve to the same root; `lib/` matches a fresh
  `scripts/build.mjs` (no drift). `npm test` green (15 core + client simulation).
- Move-route owner check `reqRoot !== root && …` short-circuits for the owner, so
  owner moves behave exactly as before.

## Guarantee (b): works for scoped users — ⚠️ MOSTLY, one real hole

Verified working:
- HTTP routes rebuild against `<userRoot>/<name>/projects` per request; header
  passthrough confirmed at the transport layer (dsh `http-bridge.ts` copies all request
  headers into the fetch `Request`; exact routes are owner-peer-only, so only an
  authenticated browser session reaches them).
- Name validation blocks traversal: `USER_NAME_RE` rejects `..`/all-dots; `join()`
  keeps the path inside the user root.
- Move route fails closed: invalid header → 403; scoped request can only move chats
  whose cwd already lives in that user's scope (`rootForCwd` check).
- Agent tools follow the chat: the registered closure re-reads
  `agent.session?.header?.cwd` at execution time, so a chat moved into a project picks
  up the right root.

### FINDING 1 (HIGH): agent tools fall back to the SHARED root for unscoped chats

`rootForCwd` (src/index.ts:160-167) returns `base` whenever the chat's cwd is not under
`<userRoot>/`. A sub-user can open a normal chat (cwd = dsh default directory, not under
their user root) and its agent tools are then bound to the owner's **shared** projects
root: `projects_list/read/update/delete/set_memory/…` would read and write the owner's
data. The HTTP routes are correctly scoped, but the tool path is not.

Fix options: (a) when `userRoot()` is set and the cwd is outside it, bind tools to a
refusing root (throw / return empty list) instead of `base`; or (b) have the gateway
force sub-user chats to always start inside `<userRoot>/<name>/`. (a) is the safe default.

### FINDING 2 (LOW, assumption): header trust is unverifiable from this repo

The design trusts the dsh-passwords fork (≥2.7.8-sso.17) to strip `x-dshpw-user` from
client input. If a client could inject the header, it would get *another* user's scope
(notionally), not the owner's — but the strip itself must be verified in that repo
before publishing. Not checkable here; listed as a pre-publish confirmation item.

### FINDING 3 (LOW): invalid header → 500 + log spam, not 403

In the route wrapper (src/index.ts:805-812), `rootForRequest` throws `invalid user`,
which lands in the generic `catch` → `fail(..., 'internalError', 500)` **and**
`logError` writes a full stack to `~/.dsh/logs/deep-projects.log` (1 MB rotation).
A malformed header from any source becomes a server error + log noise. The move route
already returns a clean 403; the wrapper should too (catch the invalid-user case
explicitly, status 403, no stack).

### FINDING 4 (LOW): `/uploads` dock leaks cross-user progress

`activeParts` (src/index.ts:50) is a module-global map; `/api/deep-projects/uploads`
(src/index.ts:364-369) returns every active upload to every caller — a sub-user sees
the owner's in-flight upload slugs/filenames. Cosmetic/info leak; filter by the
request's scope or add the root to the map key.

### FINDING 5 (INFO): no tests for the scoping logic

`scripts/test-core.mjs` covers core store behavior but nothing exercises
`rootForRequest`/`rootForCwd`/the wrapper. Before publishing, add unit tests: unset
env → base always; set + valid header → user root; set + bad name → throw/403;
`rootForCwd` under/over/outside the user root.

### FINDING 6 (INFO): minor name-regex edge

`USER_NAME_RE` permits a leading dot (e.g. `.foo`) — only all-dot strings are
blocked. Not a traversal, but it would create a hidden directory under the user root.
Consider rejecting a leading `.` for tidiness.

## Publish-readiness

- `package.json` already bumped to 0.5.0 manually. Note: CI (`.github/workflows/publish.yml`)
  runs `npm version patch` on every push to main, so the pushed commit will produce a
  **0.5.1** release, not 0.5.0. Harmless, but decide whether you want the feature
  tagged 0.5.0 (then push the tag yourself and `[skip ci]` the bump) or accept 0.5.1.
- npm publish stays manual (`npm publish` from this checkout) — unchanged workflow.
- README section added and accurate, except it doesn't mention FINDING 1's fallback
  behavior; update it together with the fix.
- Recommended order before publish: fix FINDING 1 (+3), add FINDING 5 tests, confirm
  FINDING 2 in dsh-passwords, then push.

## Verdict

(a) is solid — unscoped users cannot notice or be broken by this.
(b) has one real isolation hole (FINDING 1) that should be closed before sub-users
are trusted with the feature; everything else is polish.

---

**RESOLVED 2026-12-28** (same day, after review): FINDING 1 → B10 (tools refuse
outside the user scope), FINDING 3 → B11 (clean 403), FINDING 4 → B12 (dock
filtered per root), FINDING 6 → B13 (no leading-dot names), FINDING 5 →
`scripts/test-scoping.mjs` (27 cases, wired into `npm test`). FINDING 2 verified
in dsh-passwords 2.7.8-sso.18 (`src/proxy.ts:911` strips the header from client
input, `:979` sets it for sub-users only). Shipped as v0.5.1, published to npm,
profile synced + dsh-web restarted, plugin loads clean. Details: BUGS.md B10-B13.
