// src/scope/userRoots.ts
import { homedir } from "node:os";
import { join, resolve } from "node:path";
function projectsRoot() {
  return process.env.DSH_PROJECTS_ROOT?.trim() || join(homedir(), "deep-projects");
}
var USER_NAME_RE = /^(?!owner$)[A-Za-z0-9_@-][A-Za-z0-9_.@-]{0,63}$/;
function userRoot() {
  const v = process.env.DSH_PROJECTS_USER_ROOT?.trim() ?? "";
  return v === "" ? "" : resolve(v);
}
function userProjectsRoot(name) {
  return join(userRoot(), name, "projects");
}

// src/scope/InvalidUserError.ts
var InvalidUserError = class extends Error {
  constructor() {
    super("invalid user");
    this.name = "InvalidUserError";
  }
};

// src/scope/rootForRequest.ts
import { createHmac, timingSafeEqual } from "node:crypto";
function rootForRequest(request, base) {
  const raw = request.headers.get("x-dshpw-user");
  const name = raw?.trim() ?? "";
  if (userRoot() === "" || raw === null) return base;
  if (name === "") throw new InvalidUserError();
  if (!USER_NAME_RE.test(name)) throw new InvalidUserError();
  const secret = process.env.DSH_PROJECTS_HEADER_SECRET ?? "";
  if (secret !== "") {
    const got = Buffer.from(request.headers.get("x-dshpw-sig")?.trim() ?? "");
    const minute = Math.floor(Date.now() / 6e4);
    const good = [minute, minute - 1, minute + 1].some((m) => {
      const want = Buffer.from(createHmac("sha256", secret).update(`${name}
${m}`).digest("hex"));
      return want.length === got.length && timingSafeEqual(want, got);
    });
    if (!good) throw new InvalidUserError();
  }
  return userProjectsRoot(name);
}

// src/scope/rootForCwd.ts
import { resolve as resolve2 } from "node:path";
function rootForCwd(cwd, base) {
  const ur = userRoot();
  if (ur === "") return base;
  if (!cwd) return null;
  cwd = resolve2(cwd);
  const prefix = resolve2(ur) + "/";
  if (!cwd.startsWith(prefix)) return cwd === resolve2(base) || cwd.startsWith(resolve2(base) + "/") ? base : null;
  const name = cwd.slice(prefix.length).split("/")[0] ?? "";
  return USER_NAME_RE.test(name) ? userProjectsRoot(name) : null;
}

// src/scope/liveChats.ts
import { resolve as resolve3 } from "node:path";
function liveCwds(agents) {
  try {
    return [...agents?.roots?.() ?? []].map((a) => a?.session?.header?.cwd).filter((c) => typeof c === "string");
  } catch {
    return [];
  }
}
function chatsInProject(cwds, root, slug) {
  const dir = resolve3(root, slug);
  return cwds.filter((c) => {
    const r = resolve3(c);
    return r === dir || r.startsWith(dir + "/");
  }).length;
}

// src/sharing/sharingErrors.ts
var ReadOnlyError = class extends Error {
  constructor() {
    super("read-only: this is a shared project you can only read");
    this.name = "ReadOnlyError";
  }
};
var NotSharedError = class extends Error {
  constructor() {
    super("no such project");
    this.name = "NotSharedError";
  }
};

// src/sharing/sharingConfig.ts
import { basename, dirname } from "node:path";
var sharingOn = () => userRoot() !== "" && process.env.DSH_PROJECTS_SHARING === "1";
var MAX_MEMBERS = 50;
function userOfRoot(root) {
  const ur = userRoot();
  if (ur === "" || !root.startsWith(ur.replace(/\/+$/, "") + "/")) return null;
  const name = basename(dirname(root));
  return USER_NAME_RE.test(name) ? name : null;
}

// src/sharing/members.ts
import { readFile as readFile4, writeFile as writeFile2, rename as rename3 } from "node:fs/promises";
import { join as join15 } from "node:path";

// src/projects/constants.ts
var STATE_NAME = ".projects.json";
var AGENTS_NAME = "AGENTS.md";
var KNOWLEDGE_DIR = "knowledge";
var DEFAULT_AGENTS = `# Project instructions

Describe the project, its conventions, and anything the agent should always
know when working here.

Read files in knowledge/ when relevant.
`;
var INSTRUCTIONS_MAX = 32 * 1024;
var instructionsTooLarge = () => `instructions too large (max ${INSTRUCTIONS_MAX / 1024} KB): move bulk text into knowledge/ files`;
var MEMORY_NAME = "AGENTS.local.md";
var LEGACY_NOTES = "notes.md";
var MEMORY_MAX = 2e4;
var MEMORY_HEADER = `# Project memory

<!-- deep-projects: loaded into every chat in this project. Agents: the project goal
says what this project is for; keep your work aligned with it and update it with
projects_update when the user changes direction. Keep the memory list current: add
lasting facts, decisions and user preferences with projects_add_note; fix or remove
wrong or stale lines with projects_set_memory. One bullet per memory. -->
`;
var GOAL_OPEN = "## Project goal\n<!-- dsh-projects:goal -->\n";
var GOAL_CLOSE = "\n<!-- /dsh-projects:goal -->\n";
var GOAL_MAX = 2e3;
var NAME_MAX = 60;
var DESCRIPTION_MAX = 500;

// src/projects/slug.ts
import { createHash } from "node:crypto";
var SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/;
function isValidSlug(slug) {
  return typeof slug === "string" && SLUG_RE.test(slug);
}
function assertSlug(slug) {
  if (!isValidSlug(slug)) throw new Error("invalid slug: " + JSON.stringify(String(slug).slice(0, 80)));
}
function slugify(name) {
  if (!name.trim()) throw new Error("invalid name");
  const s = name.trim().normalize("NFD").replace(new RegExp("\\p{M}", "gu"), "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return s || "p-" + createHash("sha1").update(name.trim()).digest("hex").slice(0, 8);
}

// src/projects/rootLock.ts
var rootLocks = /* @__PURE__ */ new Map();
async function withRootLock(root, action) {
  const prev = rootLocks.get(root) ?? Promise.resolve();
  const run = prev.then(action, action);
  const tail = run.then(() => void 0, () => void 0);
  rootLocks.set(root, tail);
  void tail.then(() => {
    if (rootLocks.get(root) === tail) rootLocks.delete(root);
  });
  return run;
}

// src/projects/fileHistory.ts
import { mkdir, rm, readdir, stat, cp } from "node:fs/promises";
import { join as join2 } from "node:path";
var HISTORY_DIR = ".history";
var HISTORY_KEEP = 10;
async function snapshotFile(root, slug, name) {
  assertSlug(slug);
  const src = join2(root, slug, name);
  try {
    await stat(src);
  } catch {
    return;
  }
  const dir = join2(root, slug, HISTORY_DIR);
  await mkdir(dir, { recursive: true });
  const base = `${name}.${(/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-")}`;
  let dest = join2(dir, base);
  for (let i = 1; await stat(dest).then(() => true, () => false); i++) dest = join2(dir, `${base}-${i}`);
  await cp(src, dest);
  const old = (await readdir(dir)).filter((f) => f.startsWith(name + ".")).sort();
  for (const f of old.slice(0, Math.max(0, old.length - HISTORY_KEEP))) await rm(join2(dir, f), { force: true });
}

// src/projects/projectState.ts
import { mkdir as mkdir2, readdir as readdir2, readFile, stat as stat2 } from "node:fs/promises";
import { join as join3 } from "node:path";

// src/projects/atomicWrite.ts
import { writeFile, rename } from "node:fs/promises";
async function writeFileAtomically(path, data) {
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, path);
}

// src/projects/projectState.ts
function statePath(root) {
  return join3(root, STATE_NAME);
}
async function loadState(root) {
  try {
    const raw = await readFile(statePath(root), "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return { records: parsed, assignments: [] };
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.records)) {
      return {
        version: 1,
        records: parsed.records,
        assignments: Array.isArray(parsed.assignments) ? parsed.assignments : []
      };
    }
  } catch {
  }
  return reconcile(root, { records: [], assignments: [] });
}
async function saveState(root, state) {
  await mkdir2(root, { recursive: true });
  await writeFileAtomically(statePath(root), JSON.stringify({ version: 1, ...state }, null, 2));
}
async function reconcile(root, state) {
  const records = state.records;
  let entries = [];
  try {
    entries = (await readdir2(root)).filter((n) => !n.startsWith(".") && !n.endsWith(STATE_NAME));
  } catch {
    return state;
  }
  const bySlug = new Map(records.map((r) => [r.slug, r]));
  const out = [];
  for (const name of entries.sort()) {
    let st;
    try {
      st = await stat2(join3(root, name));
      if (!st.isDirectory()) continue;
    } catch {
      continue;
    }
    if (!isValidSlug(name)) continue;
    const existing = bySlug.get(name);
    if (existing) {
      out.push(existing);
      continue;
    }
    const born = st.birthtimeMs > 0 ? st.birthtime : st.mtime;
    out.push({
      slug: name,
      name,
      createdAt: born.toISOString()
    });
  }
  return { ...state, records: out };
}
async function listProjects(root) {
  return (await loadFullState(root)).records;
}
async function loadFullState(root) {
  return reconcile(root, await loadState(root));
}

// src/projects/chatAssignments.ts
async function setChatProject(root, sessionId, slug) {
  await withRootLock(root, async () => {
    const state = await loadFullState(root);
    if (slug !== null) {
      assertSlug(slug);
      if (!state.records.some((r) => r.slug === slug)) throw new Error("no such project");
    }
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const rest = state.assignments.filter((a) => a.sessionId !== sessionId);
    await saveState(root, {
      version: 1,
      records: state.records,
      assignments: slug === null ? rest : [...rest, { sessionId, slug, at }]
    });
  });
}
async function listChatProjects(root) {
  return (await loadFullState(root)).assignments;
}
async function pruneChatProjects(root, liveSessionIds) {
  await withRootLock(root, async () => {
    const state = await loadFullState(root);
    if (liveSessionIds.length === 0) return;
    const live = new Set(liveSessionIds);
    const cutoff = Date.now() - 24 * 36e5;
    const kept = state.assignments.filter((a) => live.has(a.sessionId) || Date.parse(a.at) > cutoff);
    if (kept.length !== state.assignments.length) {
      await saveState(root, { version: 1, records: state.records, assignments: kept });
    }
  });
}

// src/projects/projectMemory.ts
import { readFile as readFile2, rm as rm2, stat as stat3 } from "node:fs/promises";
import { join as join4 } from "node:path";

// src/projects/memoryText.ts
var stripMarkers = (t) => t.replaceAll("<!-- dsh-projects:goal -->", "").replaceAll("<!-- /dsh-projects:goal -->", "");

// src/projects/projectMemory.ts
async function memoryFile(root, slug) {
  assertSlug(slug);
  const rec = (await listProjects(root)).find((r) => r.slug === slug);
  if (!rec) throw new Error("no such project");
  const dir = join4(root, slug);
  const path = join4(dir, MEMORY_NAME);
  try {
    await stat3(path);
  } catch {
    let legacy = "";
    try {
      legacy = await readFile2(join4(dir, LEGACY_NOTES), "utf8");
    } catch {
    }
    if (legacy.trim()) {
      await writeFileAtomically(path, MEMORY_HEADER + "\n" + legacy.trimEnd() + "\n");
      await rm2(join4(dir, LEGACY_NOTES), { force: true });
    }
  }
  return path;
}
function parseMemory(text) {
  let rest = text.replace(/^# Project memory\n\n<!--[\s\S]*?-->\n/, "").replace(/^\n+/, "");
  let goal = "";
  if (rest.startsWith(GOAL_OPEN)) {
    const end = rest.indexOf(GOAL_CLOSE);
    if (end >= 0) {
      goal = rest.slice(GOAL_OPEN.length, end).trim();
      rest = rest.slice(end + GOAL_CLOSE.length).replace(/^\n+/, "");
    }
  }
  return { goal, body: rest };
}
async function readMemory(root, slug) {
  const path = await memoryFile(root, slug);
  let text = "";
  try {
    text = await readFile2(path, "utf8");
  } catch {
  }
  return { path, ...parseMemory(text) };
}
async function writeMemory(path, goal, body, snap) {
  const next = MEMORY_HEADER + (goal ? "\n" + GOAL_OPEN + goal + GOAL_CLOSE : "") + (body ? "\n" + body + "\n" : "");
  if (snap) {
    if (await readFile2(path, "utf8").catch(() => null) === next) return;
    await snapshotFile(snap.root, snap.slug, MEMORY_NAME);
  }
  await writeFileAtomically(path, next);
}
async function readNotes(root, slug) {
  return (await readMemory(root, slug)).body;
}
async function setNotesUnlocked(root, slug, text, snap = false) {
  const { path, goal } = await readMemory(root, slug);
  const body = stripMarkers(parseMemory(text).body).trim();
  if (body.length > MEMORY_MAX) throw new Error(`memory too long (max ${MEMORY_MAX} chars)`);
  await writeMemory(path, goal, body, snap ? { root, slug } : void 0);
  return body ? body + "\n" : "";
}
async function setNotes(root, slug, text) {
  return withRootLock(root, async () => {
    return setNotesUnlocked(root, slug, text, true);
  });
}
async function readGoal(root, slug) {
  return (await readMemory(root, slug)).goal;
}
async function setGoal(root, slug, text) {
  return withRootLock(root, async () => {
    const { path, body } = await readMemory(root, slug);
    const goal = stripMarkers(text).trim();
    if (goal.length > GOAL_MAX) throw new Error(`goal too long (max ${GOAL_MAX} chars)`);
    await writeMemory(path, goal, body.trim(), { root, slug });
    return goal;
  });
}
async function appendNote(root, slug, text, source = "user") {
  return withRootLock(root, async () => {
    const body = stripMarkers(text).trim().replace(/\s+/g, " ");
    if (!body) throw new Error("empty note");
    if (body.length > 2e3) throw new Error("note too long (max 2000 chars)");
    const existing = (await readMemory(root, slug)).body.trimEnd();
    const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    return setNotesUnlocked(root, slug, (existing ? existing + "\n" : "") + `- ${body} _(${source === "agent" ? "agent, " : ""}${stamp})_`);
  });
}

// src/projects/projectDetail.ts
import { readFile as readFile3 } from "node:fs/promises";
import { join as join9 } from "node:path";

// src/projects/knowledgeFiles.ts
import { cp as cp2, lstat, mkdir as mkdir3, readdir as readdir5, realpath, rm as rm3, stat as stat5 } from "node:fs/promises";
import { basename as basename2, dirname as dirname3, join as join8 } from "node:path";

// src/files/listFilesRecursively.ts
import { readdir as readdir3 } from "node:fs/promises";
import { join as join5 } from "node:path";
async function listFilesRecursively(dir, rel = "") {
  const out = [];
  for (const e of await readdir3(join5(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...await listFilesRecursively(dir, r));
    else if (e.isFile()) out.push(r);
  }
  return out;
}

// src/quota/limits.ts
var num = (k, d) => {
  const n = Number(process.env[k]);
  return Number.isFinite(n) && n >= 0 && process.env[k] ? n : d;
};
var limits = () => ({
  bytes: num("DSH_PROJECTS_QUOTA_BYTES", 0),
  projects: num("DSH_PROJECTS_MAX_PROJECTS", 0),
  fileBytes: num("DSH_PROJECTS_MAX_FILE_BYTES", 0),
  // default cap only when per-user scoping is on, so single-user installs behave as before
  pieceBytes: num("DSH_PROJECTS_MAX_PIECE_BYTES", userRoot() !== "" ? 16 * 1024 * 1024 : 0)
});

// src/http/responses.ts
var parse = (request) => new URL(request.url).searchParams;
function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" }
  });
}
function describe(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/http/readJson.ts
var BodyTooLargeError = class extends Error {
  constructor() {
    super("request body too large");
  }
};
async function readJson(request, maxBytes = 64 * 1024) {
  if (Number(request.headers.get("content-length")) > maxBytes) throw new BodyTooLargeError();
  const reader = request.body?.getReader();
  const chunks = [];
  let n = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > maxBytes) {
      void reader.cancel().catch(() => {
      });
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) ?? {};
  } catch {
    return {};
  }
}

// src/http/errorLog.ts
import { homedir as homedir2 } from "node:os";
import { join as join6, dirname as dirname2 } from "node:path";
import { appendFileSync, mkdirSync, statSync, renameSync } from "node:fs";
var LOG_FILE = join6(homedir2(), ".dsh", "logs", "deep-projects.log");
var LOG_MAX_BYTES = 1024 * 1024;
function appendRotating(file, line) {
  mkdirSync(dirname2(file), { recursive: true });
  try {
    if (statSync(file).size > LOG_MAX_BYTES) renameSync(file, file + ".1");
  } catch {
  }
  appendFileSync(file, line);
}
function logError(request, error) {
  try {
    let where = "";
    if (request) {
      const u = new URL(request.url);
      where = `${request.method} ${u.pathname}${u.search} `;
    }
    const detail = error instanceof Error ? error.stack ?? error.message : String(error);
    const line = `${(/* @__PURE__ */ new Date()).toISOString()} deep-projects ERROR ${where}${detail}
`;
    console.error(line.trimEnd());
    appendRotating(LOG_FILE, line);
  } catch {
  }
}

// src/http/failResponse.ts
function fail(request, error, code, status) {
  logError(request, error);
  return json({ ok: false, code, error: describe(error) }, status);
}

// src/quota/QuotaError.ts
var QuotaError = class extends Error {
  constructor(msg, limit, used) {
    super(msg);
    this.limit = limit;
    this.used = used;
  }
  limit;
  used;
  code = "quotaExceeded";
};
var quotaResponse = (e) => json({ ok: false, code: e.code, error: e.message, limit: e.limit, used: e.used }, 413);

// src/quota/rootUsage.ts
import { readdir as readdir4, stat as stat4 } from "node:fs/promises";
import { join as join7 } from "node:path";
var cache = /* @__PURE__ */ new Map();
var invalidateUsage = (root) => void cache.delete(root);
async function rootUsage(root) {
  const hit = cache.get(root);
  if (hit && Date.now() - hit.at < 3e4) return hit.bytes;
  let bytes = 0;
  const walk = async (dir) => {
    for (const e of await readdir4(dir, { withFileTypes: true }).catch(() => [])) {
      const p = join7(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== ".trash") await walk(p);
      } else if (e.isFile()) bytes += (await stat4(p).catch(() => null))?.size ?? 0;
    }
  };
  await walk(root);
  cache.set(root, { at: Date.now(), bytes });
  return bytes;
}

// src/quota/reservations.ts
var reserved = /* @__PURE__ */ new Map();
var reservedBy = (root, except) => {
  const m = reserved.get(root);
  if (!m) return 0;
  let n = 0;
  for (const [k, v] of m) {
    if (v.ttl && Date.now() - v.at > 12e4) {
      m.delete(k);
      continue;
    }
    if (k !== except) n += v.bytes;
  }
  return n;
};
function holdReservation(root, key, bytes, ttl) {
  let m = reserved.get(root);
  if (!m) reserved.set(root, m = /* @__PURE__ */ new Map());
  m.set(key, { bytes, at: Date.now(), ttl });
}
function release(root, key) {
  const m = reserved.get(root);
  if (m?.delete(key) && !m.size) reserved.delete(root);
}

// src/quota/quotaChecks.ts
async function checkQuota(root, addBytes, key) {
  const { bytes: max } = limits();
  if (!max) return;
  const used = await rootUsage(root);
  const total = used + reservedBy(root, key) + addBytes;
  if (total > max) throw new QuotaError(`storage quota exceeded (${total} of ${max} bytes)`, max, used);
}
async function reserve(root, key, bytes, ttl = false, alive = () => true) {
  await checkQuota(root, bytes, key);
  if (!alive()) return;
  holdReservation(root, key, bytes, ttl);
}
function checkFileSize(size) {
  const { fileBytes: max } = limits();
  if (max && size > max) throw new QuotaError(`file too large (${size} bytes, max ${max})`, max, size);
}
function checkProjectCount(count) {
  const { projects: max } = limits();
  if (max && count >= max) throw new QuotaError(`project limit reached (max ${max})`, max, count);
}
async function usageInfo(root, projects) {
  const l = limits();
  return { bytes: l.bytes ? await rootUsage(root) : null, projects, limits: l };
}

// src/quota/uploadStreams.ts
import { Transform } from "node:stream";
function meterStream(root, key, base, declared) {
  let n = 0;
  let dead = false;
  return new Transform({
    transform(chunk, _enc, cb) {
      n += chunk.length;
      try {
        checkFileSize(base + n);
      } catch (e) {
        return cb(e);
      }
      if (n <= declared) return cb(null, chunk);
      reserve(root, key, n, false, () => !dead).then(() => cb(null, chunk), cb);
    },
    destroy(err, cb) {
      dead = true;
      if (err) release(root, key);
      cb(err);
    }
  });
}
function capStream(max, what = "upload") {
  let n = 0;
  return new Transform({
    transform(chunk, _enc, cb) {
      n += chunk.length;
      cb(max && n > max ? new QuotaError(`${what} exceeds ${max} bytes`, max, n) : null, chunk);
    }
  });
}

// src/projects/knowledgeFiles.ts
async function treeSize(dir) {
  let n = 0;
  for (const f of await listFilesRecursively(dir)) n += (await stat5(join8(dir, f))).size;
  return n;
}
async function listKnowledgeFiles(root, slug) {
  try {
    const files = (await readdir5(join8(root, slug, KNOWLEDGE_DIR))).filter((f) => !f.startsWith("."));
    return (await Promise.all(files.map(async (f) => {
      const st = await stat5(join8(root, slug, KNOWLEDGE_DIR, f));
      if (st.isDirectory()) return { name: f, size: await treeSize(join8(root, slug, KNOWLEDGE_DIR, f)), mtime: st.mtimeMs, dir: true };
      if (!st.isFile()) return null;
      return { name: f, size: st.size, mtime: st.mtimeMs };
    }))).filter(Boolean);
  } catch {
    return [];
  }
}
async function importKnowledge(root, slug, src) {
  assertSlug(slug);
  const rec = (await listProjects(root)).find((r) => r.slug === slug);
  if (!rec) throw new Error("no such project");
  const destDir = join8(root, slug, KNOWLEDGE_DIR);
  await mkdir3(destDir, { recursive: true });
  const name = basename2(src);
  const dest = join8(destDir, name);
  const srcStat = await lstat(src);
  if (srcStat.isSymbolicLink()) throw new Error("symlinks are not allowed");
  if (srcStat.isFile()) checkFileSize(srcStat.size);
  await checkQuota(root, srcStat.isDirectory() ? await treeSize(src) : srcStat.size);
  await cp2(src, dest, { recursive: true, filter: async (s) => !(await lstat(s)).isSymbolicLink() });
  invalidateUsage(root);
  return name;
}
function validKnowledgeName(name) {
  return typeof name === "string" && !!name && !/[\\\0]/.test(name) && name.split("/").every((x) => x && !x.startsWith("."));
}
async function assertInsideKnowledge(root, slug, dir) {
  const base = await realpath(join8(root, slug, KNOWLEDGE_DIR)).catch(() => null);
  if (base === null) return;
  const real = await realpath(dir).catch(() => null);
  if (real !== null && real !== base && !real.startsWith(base + "/")) throw new Error("invalid file name");
}
async function deleteKnowledge(root, slug, name) {
  assertSlug(slug);
  const rec = (await listProjects(root)).find((r) => r.slug === slug);
  if (!rec) throw new Error("no such project");
  if (!validKnowledgeName(name)) throw new Error("invalid file name");
  const target = join8(root, slug, KNOWLEDGE_DIR, ...name.split("/"));
  await assertInsideKnowledge(root, slug, dirname3(target));
  await rm3(target, { recursive: true, force: true });
  invalidateUsage(root);
}

// src/projects/projectDetail.ts
async function getProject(root, slug) {
  assertSlug(slug);
  const records = await listProjects(root);
  const rec = records.find((r) => r.slug === slug);
  if (!rec) return null;
  let instructions = "";
  try {
    instructions = await readFile3(join9(root, slug, AGENTS_NAME), "utf8");
  } catch {
  }
  const knowledge = await listKnowledgeFiles(root, slug);
  return { ...rec, instructions, knowledge, goal: await readGoal(root, slug) };
}

// src/projects/createProject.ts
import { mkdir as mkdir4 } from "node:fs/promises";
import { join as join10 } from "node:path";
async function createProject(root, name, description) {
  if (typeof name !== "string" || typeof description !== "string") throw new Error("name and description must be strings");
  if (description.length > 500) throw new Error("description too long (max 500)");
  return withRootLock(root, async () => {
    const state = await loadFullState(root);
    checkProjectCount(state.records.length);
    await checkQuota(root, description.length);
    const slugs = new Set(state.records.map((r) => r.slug));
    let slug = slugify(name);
    if (slugs.has(slug)) {
      let n = 2;
      const base = slug;
      const next = () => `${base.slice(0, 60 - String(n).length - 1)}-${n}`;
      while (slugs.has(next())) n++;
      slug = next();
    }
    const dir = join10(root, slug);
    await mkdir4(join10(dir, KNOWLEDGE_DIR), { recursive: true });
    await writeFileAtomically(join10(dir, AGENTS_NAME), DEFAULT_AGENTS);
    const createdAt = (/* @__PURE__ */ new Date()).toISOString();
    if (description.trim()) {
      await writeFileAtomically(join10(dir, "README.md"), description.trim() + "\n");
    }
    state.records.push({ slug, name: name.trim(), description: description.trim() || void 0, createdAt });
    await saveState(root, state);
    return { slug, name: name.trim(), description: description.trim(), createdAt };
  });
}

// src/projects/deleteProject.ts
import { mkdir as mkdir5, rename as rename2, rm as rm4 } from "node:fs/promises";
import { join as join11 } from "node:path";
async function deleteProject(root, slug) {
  assertSlug(slug);
  await withRootLock(root, async () => {
    const state = await loadFullState(root);
    if (!state.records.some((r) => r.slug === slug)) throw new Error("no such project");
    state.records = state.records.filter((r) => r.slug !== slug);
    state.assignments = state.assignments.filter((a) => a.slug !== slug);
    await saveState(root, state);
    await mkdir5(join11(root, ".trash"), { recursive: true });
    await rename2(join11(root, slug), join11(root, ".trash", `${slug}-${Date.now()}`)).catch(() => rm4(join11(root, slug), { recursive: true, force: true }));
    invalidateUsage(root);
  });
}

// src/projects/projectSettings.ts
import { rm as rm5 } from "node:fs/promises";
import { join as join12 } from "node:path";
async function setStarred(root, slug, starred) {
  return setFlag(root, slug, { starred });
}
async function setArchived(root, slug, archived) {
  return setFlag(root, slug, archived ? { archived: true, starred: false } : { archived: false });
}
async function setFlag(root, slug, patch) {
  assertSlug(slug);
  return withRootLock(root, async () => {
    const state = await loadFullState(root);
    const rec = state.records.find((r) => r.slug === slug);
    if (!rec) return null;
    Object.assign(rec, patch);
    await saveState(root, state);
    return rec;
  });
}
async function setInstructions(root, slug, text) {
  assertSlug(slug);
  const rec = (await listProjects(root)).find((r) => r.slug === slug);
  if (!rec) throw new Error("no such project");
  if (text.length > INSTRUCTIONS_MAX) throw new Error(instructionsTooLarge());
  await withRootLock(root, async () => {
    await snapshotFile(root, slug, AGENTS_NAME);
    await writeFileAtomically(join12(root, slug, AGENTS_NAME), text);
  });
}
async function renameProject(root, slug, patch) {
  assertSlug(slug);
  return withRootLock(root, async () => {
    const state = await loadFullState(root);
    const rec = state.records.find((r) => r.slug === slug);
    if (!rec) throw new Error("no such project");
    if (patch.name !== void 0) {
      if (typeof patch.name !== "string") throw new Error("name must be a string");
      const name = patch.name.trim();
      if (!name || name.length > 60) throw new Error("name must be 1-60 chars");
      rec.name = name;
    }
    if (patch.description !== void 0) {
      const d = patch.description.trim();
      rec.description = d || void 0;
      if (d) await writeFileAtomically(join12(root, slug, "README.md"), d + "\n");
      else await rm5(join12(root, slug, "README.md"), { force: true });
    }
    await saveState(root, state);
    return rec;
  });
}

// src/projects/knowledgeSearch.ts
import { stat as stat6 } from "node:fs/promises";
import { join as join13 } from "node:path";
import { Worker } from "node:worker_threads";
var SEARCH_TIMEOUT_MS = 6e4;
var searchQueues = /* @__PURE__ */ new Map();
function runSearchWorker(root, slug, query, limit, maxIndexBytes) {
  return new Promise((res, rej) => {
    const w = new Worker(new URL("./search-worker.js", import.meta.url), { workerData: { root, slug, query, limit, maxIndexBytes }, resourceLimits: { maxOldGenerationSizeMb: 512 } });
    const timer = setTimeout(() => {
      w.terminate();
      rej(new Error("search timed out (index still building? retry shortly)"));
    }, SEARCH_TIMEOUT_MS);
    const done = (f) => {
      clearTimeout(timer);
      f();
    };
    w.once("message", (m) => done(() => {
      w.terminate();
      m.ok ? res(m.r) : rej(new Error(m.error));
    }));
    w.once("error", (e) => done(() => rej(new Error(`search worker failed: ${e.message}`))));
    w.once("exit", (c) => done(() => rej(new Error(`search worker exited (code ${c})`))));
  });
}
async function searchKnowledge(root, slug, query, limit = 5) {
  assertSlug(slug);
  if (!(await listProjects(root)).some((r) => r.slug === slug)) throw new Error("no such project");
  if (!/[\p{L}\p{N}]{2,}|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(query)) throw new Error("empty query");
  const prev = searchQueues.get(root) ?? Promise.resolve();
  const job = prev.catch(() => {
  }).then(async () => {
    let cap = Infinity;
    if (limits().bytes) {
      const own = (await stat6(join13(root, slug, ".index", "search.v1.json")).catch(() => null))?.size ?? 0;
      cap = own + Math.max(0, limits().bytes - await rootUsage(root));
    }
    try {
      return await runSearchWorker(root, slug, query, limit, cap);
    } finally {
      invalidateUsage(root);
    }
  });
  searchQueues.set(root, job.catch(() => {
  }));
  return job;
}

// src/projects/garbageCollection.ts
import { readdir as readdir6, rm as rm6, stat as stat7 } from "node:fs/promises";
import { basename as basename3, join as join14 } from "node:path";
var lastGc = /* @__PURE__ */ new Map();
async function gcRoot(root) {
  const week = Date.now() - 7 * 864e5;
  for (const t of await readdir6(join14(root, ".trash")).catch(() => [])) {
    const at = Number(/-(\d{10,})$/.exec(t)?.[1]);
    if (at && at < Date.now() - 14 * 864e5) await rm6(join14(root, ".trash", t), { recursive: true, force: true });
  }
  for (const slug of await readdir6(root).catch(() => [])) {
    if (!isValidSlug(slug)) continue;
    const kd = join14(root, slug, KNOWLEDGE_DIR);
    for (const f of await readdir6(kd, { recursive: true }).catch(() => [])) {
      if (!basename3(f).startsWith(".parts-")) continue;
      const st = await stat7(join14(kd, f)).catch(() => null);
      if (st && st.mtimeMs < week) await rm6(join14(kd, f), { force: true });
    }
    const idx = join14(root, slug, ".index");
    for (const f of await readdir6(idx).catch(() => [])) {
      if (f.endsWith(".tmp")) {
        const t = await stat7(join14(idx, f)).catch(() => null);
        if (t && t.mtimeMs < Date.now() - 36e5) await rm6(join14(idx, f), { force: true });
        continue;
      }
      const m = /^(.*)\.(\d+)\.(\d+)\.txt$/.exec(f);
      if (!m) continue;
      const st = await stat7(join14(kd, m[1].replaceAll("__", "/"))).catch(() => null);
      if (!st || st.size !== Number(m[2]) || Math.floor(st.mtimeMs) !== Number(m[3])) await rm6(join14(idx, f), { force: true });
    }
  }
}
function gcRootLazy(root, log = () => {
}) {
  if (Date.now() - (lastGc.get(root) ?? 0) < 36e5) return;
  lastGc.set(root, Date.now());
  void gcRoot(root).catch(log);
}

// src/sharing/members.ts
async function readMembers(ownerRoot, slug) {
  try {
    const list = JSON.parse(await readFile4(join15(ownerRoot, slug, "members.json"), "utf8"));
    return Array.isArray(list) ? list.filter((m) => m && typeof m.user === "string" && m.role === "read") : [];
  } catch {
    return [];
  }
}
async function setMember(ownerRoot, slug, user, role) {
  if (!USER_NAME_RE.test(user)) throw new Error("invalid user name");
  if (user === userOfRoot(ownerRoot)) throw new Error("cannot share with yourself");
  if (!await getProject(ownerRoot, slug)) throw new Error("no such project");
  return withRootLock(ownerRoot, async () => {
    const next = (await readMembers(ownerRoot, slug)).filter((m) => m.user !== user);
    if (role) next.push({ user, role });
    if (next.length > MAX_MEMBERS) throw new Error(`too many members (max ${MAX_MEMBERS})`);
    const file = join15(ownerRoot, slug, "members.json");
    await writeFile2(file + ".tmp", JSON.stringify(next, null, 2));
    await rename3(file + ".tmp", file);
    return next;
  });
}

// src/sharing/sharedProjectAccess.ts
function parseRef(ref) {
  const i = ref.indexOf(":");
  if (i < 0) return null;
  const owner = ref.slice(0, i), slug = ref.slice(i + 1);
  return USER_NAME_RE.test(owner) && isValidSlug(slug) ? { owner, slug } : null;
}
async function roleFor(user, owner, slug) {
  if (!sharingOn() || user === owner) return null;
  return (await readMembers(userProjectsRoot(owner), slug)).some((m) => m.user === user) ? "read" : null;
}
async function resolveShared(user, ref) {
  const p = parseRef(ref);
  if (!user || !p || !await roleFor(user, p.owner, p.slug)) throw new NotSharedError();
  const root = userProjectsRoot(p.owner);
  if ((await listProjects(root)).find((r) => r.slug === p.slug)?.archived) throw new NotSharedError();
  return { root, ...p };
}

// src/sharing/sharedWithMe.ts
import { readdir as readdir7 } from "node:fs/promises";
async function sharedWithMe(user) {
  const out = [];
  if (!sharingOn()) return out;
  for (const owner of await readdir7(userRoot()).catch(() => [])) {
    if (owner === user || !USER_NAME_RE.test(owner)) continue;
    const root = userProjectsRoot(owner);
    const slugs = [];
    for (const s of await readdir7(root).catch(() => [])) {
      if (isValidSlug(s) && (await readMembers(root, s)).some((m) => m.user === user)) slugs.push(s);
    }
    if (!slugs.length) continue;
    for (const r of await listProjects(root)) {
      if (slugs.includes(r.slug) && !r.archived) out.push({ ref: `${owner}:${r.slug}`, owner, role: "read", slug: r.slug, name: r.name, description: r.description });
    }
  }
  return out;
}

// src/tools/addKnowledgeTool.ts
import { realpath as realpath2 } from "node:fs/promises";
import { dirname as dirname5, resolve as resolve4 } from "node:path";

// src/audit/auditLog.ts
import { homedir as homedir3 } from "node:os";
import { join as join16, dirname as dirname4, basename as basename4 } from "node:path";
var auditFile = (user) => join16(homedir3(), ".dsh", "logs", user === "owner" || !USER_NAME_RE.test(user) ? "deep-projects-audit.log" : `deep-projects-audit.${user}.log`);
function audit(user, via, action, slug, detail = {}) {
  try {
    const label = user === "owner" ? "owner" : `sub:${user}`;
    appendRotating(auditFile(user), JSON.stringify({ ts: (/* @__PURE__ */ new Date()).toISOString(), user: label, via, action, slug, detail }) + "\n");
  } catch {
  }
}
function auditTool(root, action, slug, detail = {}) {
  const ur = userRoot();
  const name = ur && root.startsWith(ur.replace(/\/+$/, "") + "/") ? basename4(dirname4(root)) : "owner";
  audit(name, "tool", action, slug, detail);
}

// src/audit/auditRoute.ts
var PEEK = /* @__PURE__ */ new Set(["rename", "star", "archive", "move", "share"]);
var last = (request) => new URL(request.url).pathname.split("/").pop() ?? "";
function peekBody(request) {
  return request.method === "POST" && PEEK.has(last(request)) ? request.clone() : null;
}
async function auditRoute(request, res, peek) {
  try {
    if (request.method !== "POST" || res.status >= 400) return;
    const act = last(request);
    const q = new URL(request.url).searchParams;
    const hdr = request.headers.get("x-dshpw-user")?.trim() ?? "";
    const user = userRoot() && USER_NAME_RE.test(hdr) ? hdr : "owner";
    const size = Number(request.headers.get("content-length")) || void 0;
    const body = peek ? await peek.json().catch(() => ({})) : {};
    const out = await res.clone().json().catch(() => ({}));
    const slug = act === "create" ? out?.project?.slug ?? null : act === "move" ? body.slug ?? null : q.get("slug");
    const w = (action, detail = {}) => audit(user, "route", action, slug, detail);
    switch (act) {
      case "create":
        return w("create", { name: out?.project?.name });
      case "delete":
        return w("delete");
      case "rename":
        if (body.name !== void 0 || body.description !== void 0) w("rename", { name: body.name });
        if (typeof body.goal === "string") w("goal", { size: body.goal.length });
        return;
      case "instructions":
        return w("instructions", { size });
      case "notes":
        return w("memory-set", { size });
      case "note":
        return w("note", { size });
      case "star":
        return w("star", { starred: !!body.starred });
      case "archive":
        return w("archive", { archived: !!body.archived });
      case "knowledge-delete":
        return w("knowledge-delete", { name: q.get("name") });
      case "knowledge-upload":
        return out?.done === true ? w("knowledge-upload", { name: out.name ?? q.get("name") }) : void 0;
      case "move":
        return w("move", { to: body.slug ?? null });
      case "share":
        return w("share", { user: body.user, role: body.role });
    }
  } catch {
  }
}

// src/tools/toolOutput.ts
var renderAsJson = (_args, value) => [{ type: "text", text: JSON.stringify(value) }];
var projectRecordSchema = {
  type: "object",
  properties: {
    slug: { type: "string" },
    name: { type: "string" },
    description: { type: "string" },
    starred: { type: "boolean" },
    archived: { type: "boolean" },
    createdAt: { type: "string" }
  },
  required: ["slug", "name", "createdAt"]
};

// src/tools/addKnowledgeTool.ts
function createAddKnowledgeTool(ctx) {
  return {
    name: "projects_add_knowledge",
    description: "Copy an existing file (or directory) from disk into a project's knowledge/ folder so future chats in that workspace can read it.",
    parameters: {
      type: "object",
      properties: {
        slug: { type: "string", description: "Project slug." },
        source: { type: "string", description: "Absolute path of the file or directory to copy." }
      },
      required: ["slug", "source"]
    },
    output: {
      schema: {
        type: "object",
        properties: { ok: { type: "boolean" }, name: { type: "string" } },
        required: ["ok", "name"]
      },
      render: renderAsJson
    },
    execute: async (args) => {
      const source = await resolveSourcePath(ctx.root(), args.source);
      const name = await importKnowledge(ctx.root(), args.slug, source);
      auditTool(ctx.root(), "knowledge-import", args.slug, { name });
      return { ok: true, name };
    }
  };
}
async function resolveSourcePath(root, source) {
  if (userRoot() === "") return source;
  const own = await realpath2(dirname5(root)).catch(() => dirname5(root)) + "/";
  const real = await realpath2(resolve4(source)).catch(() => {
    throw new Error("source not found");
  });
  if (!real.startsWith(own)) throw new Error("source must be inside your own folder");
  return real;
}

// src/tools/addNoteTool.ts
function createAddNoteTool(ctx) {
  return {
    name: "projects_add_note",
    description: "Add one memory to a project's memory (AGENTS.local.md, auto-loaded into every chat in that project). Use proactively whenever you learn a lasting fact, decision, or user preference about the project. Don't add duplicates; use projects_set_memory to fix stale ones.",
    parameters: {
      type: "object",
      properties: {
        slug: { type: "string", description: "Project slug from projects_list." },
        text: { type: "string", description: "The memory (one line, max 2000 chars)." }
      },
      required: ["slug", "text"]
    },
    output: {
      schema: {
        type: "object",
        properties: { ok: { type: "boolean" }, notes: { type: "string" } },
        required: ["ok", "notes"]
      },
      render: renderAsJson
    },
    execute: async (args) => {
      const notes = await appendNote(ctx.root(), args.slug, args.text, "agent");
      auditTool(ctx.root(), "note", args.slug, { size: args.text.length });
      return { ok: true, notes };
    }
  };
}

// src/tools/createProjectTool.ts
import { join as join17 } from "node:path";
function createCreateProjectTool(ctx) {
  return {
    name: "projects_create",
    description: "Create a new dsh-project workspace (folder + AGENTS.md + knowledge/). Use when the user asks to start a project or to group work under a name.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Display name (1-60 chars)." },
        description: { type: "string", description: "Optional one-line description." }
      },
      required: ["name"]
    },
    output: {
      schema: {
        type: "object",
        properties: {
          ok: { type: "boolean" },
          project: projectRecordSchema,
          path: { type: "string" }
        },
        required: ["ok", "project", "path"]
      },
      render: renderAsJson
    },
    execute: async (args) => {
      const project = await createProject(ctx.root(), args.name, args.description ?? "");
      auditTool(ctx.root(), "create", project.slug, { name: project.name });
      return { ok: true, project, path: join17(ctx.root(), project.slug) };
    }
  };
}

// src/tools/deleteProjectTool.ts
function createDeleteProjectTool(ctx) {
  return {
    name: "projects_delete",
    description: "Delete a dsh-project: removes its folder (instructions, knowledge files) and metadata. Existing sessions are kept. IRREVERSIBLE: only call after the user explicitly asked to delete this project; refuses while any chat is working inside it.",
    parameters: {
      type: "object",
      properties: {
        slug: { type: "string", description: "Project slug to delete." },
        confirm: { type: "boolean", description: "Must be true: the user explicitly asked to delete this project." }
      },
      required: ["slug", "confirm"]
    },
    output: {
      schema: {
        type: "object",
        properties: { ok: { type: "boolean" } },
        required: ["ok"]
      },
      render: renderAsJson
    },
    execute: async (args) => {
      if (args.confirm !== true) throw new Error("refused: confirm must be true, and only after the user explicitly asked to delete this project. Ask the user first.");
      const n = chatsInProject(ctx.liveCwds(), ctx.root(), args.slug);
      if (n > 0) throw new Error(`refused: ${n} chat(s) are working inside this project (possibly this one). Ask the user to delete it from the projects UI instead.`);
      await deleteProject(ctx.root(), args.slug);
      auditTool(ctx.root(), "delete", args.slug);
      return { ok: true };
    }
  };
}

// src/tools/listProjectsTool.ts
function createListProjectsTool(ctx) {
  return {
    name: "projects_list",
    description: "List projects: named workspaces (each with AGENTS.md instructions and a knowledge/ folder) that group related chats. Returns slug, name, description, star state, and archived flag (archived projects are hidden from the UI but still listed here).",
    parameters: { type: "object", properties: {} },
    output: {
      schema: {
        type: "object",
        properties: { projects: { type: "array", items: projectRecordSchema } },
        required: ["projects"]
      },
      render: renderAsJson
    },
    execute: async () => {
      const me = sharingOn() ? userOfRoot(ctx.root()) : null;
      return { projects: await listProjects(ctx.root()), ...me ? { shared: await sharedWithMe(me) } : {} };
    }
  };
}

// src/tools/readProjectTool.ts
function createReadProjectTool(ctx) {
  return {
    name: "projects_read",
    description: "Read a dsh-project: goal, custom instructions (AGENTS.md), project memory, and the list of knowledge files.",
    parameters: {
      type: "object",
      properties: { slug: { type: "string", description: "Project slug from projects_list." } },
      required: ["slug"]
    },
    output: {
      schema: {
        type: "object",
        properties: {
          slug: { type: "string" },
          name: { type: "string" },
          description: { type: "string" },
          starred: { type: "boolean" },
          createdAt: { type: "string" },
          instructions: { type: "string" },
          goal: { type: "string" },
          memory: { type: "string" },
          knowledge: {
            type: "array",
            items: {
              type: "object",
              properties: { name: { type: "string" }, size: { type: "number" }, mtime: { type: "number" } },
              required: ["name", "size", "mtime"]
            }
          }
        },
        required: ["slug", "name", "createdAt", "instructions", "knowledge"]
      },
      render: renderAsJson
    },
    execute: async (args) => {
      const t = await ctx.target(args.slug);
      const project = await getProject(t.root, t.slug);
      if (!project) throw new Error("no such project: " + args.slug);
      return { ...project, memory: await readNotes(t.root, t.slug) };
    }
  };
}

// src/tools/searchKnowledgeTool.ts
function createSearchKnowledgeTool(ctx) {
  return {
    name: "projects_search_knowledge",
    description: "Search a project's knowledge documents (md, txt, html, PDF) and return the best matching passages with file names. Use this first for questions about uploaded docs/lecture slides. Large data files (csv, json, xlsx...) are not searched: analyse those with code (python/duckdb) straight from <project>/knowledge/.",
    parameters: {
      type: "object",
      properties: {
        slug: { type: "string", description: "Project slug." },
        query: { type: "string", description: "Keywords to look for." },
        limit: { type: "number", description: "Max passages (default 5)." }
      },
      required: ["slug", "query"]
    },
    output: {
      schema: {
        type: "object",
        properties: { ok: { type: "boolean" }, hits: { type: "array" }, skipped: { type: "array" } },
        required: ["ok", "hits"]
      },
      render: renderAsJson
    },
    execute: async (args) => {
      const t = await ctx.target(args.slug);
      const r = await searchKnowledge(t.root, t.slug, args.query, args.limit ?? 5);
      return { ok: true, ...r };
    }
  };
}

// src/tools/setMemoryTool.ts
function createSetMemoryTool(ctx) {
  return {
    name: "projects_set_memory",
    description: "Replace a project's whole memory list (AGENTS.local.md body; the header is kept). Use to correct, merge, or remove wrong or outdated memories. Pass every bullet you want to keep, one '- ' line each. Returns the saved memory.",
    parameters: {
      type: "object",
      properties: {
        slug: { type: "string", description: "Project slug from projects_list." },
        text: { type: "string", description: "Full new memory body: markdown bullets, one per line (max 20000 chars). Empty clears it." }
      },
      required: ["slug", "text"]
    },
    output: {
      schema: {
        type: "object",
        properties: { ok: { type: "boolean" }, notes: { type: "string" } },
        required: ["ok", "notes"]
      },
      render: renderAsJson
    },
    execute: async (args) => {
      const notes = await setNotes(ctx.root(), args.slug, args.text);
      auditTool(ctx.root(), "memory-set", args.slug, { size: args.text.length });
      return { ok: true, notes };
    }
  };
}

// src/tools/updateProjectTool.ts
function createUpdateProjectTool(ctx) {
  return {
    name: "projects_update",
    description: "Change a dsh-project's settings: name, description, goal, custom instructions (replaces AGENTS.md), pinned, and/or archived state. Pass only the fields to change. For memories use projects_add_note / projects_set_memory instead.",
    parameters: {
      type: "object",
      properties: {
        slug: { type: "string", description: "Project slug from projects_list." },
        name: { type: "string", description: "New display name (1-60 chars)." },
        description: { type: "string", description: "New one-line description (empty clears it)." },
        goal: { type: "string", description: "What the project is for / what done looks like (empty clears it). Shown to every chat in the project." },
        instructions: { type: "string", description: "Full new AGENTS.md content (replaces it; max 32 KB; read it with projects_read first). The old version is kept in .history/." },
        pinned: { type: "boolean", description: "Pin to (true) or unpin from (false) the sidebar." },
        archived: { type: "boolean", description: "Archive (true: hidden from lists, files kept) or restore (false)." }
      },
      required: ["slug"]
    },
    output: {
      schema: {
        type: "object",
        properties: { ok: { type: "boolean" }, changed: { type: "array", items: { type: "string" } } },
        required: ["ok", "changed"]
      },
      render: renderAsJson
    },
    execute: async (args) => {
      await validateUpdate(ctx.root(), args);
      const changed = await applyUpdate(ctx.root(), args);
      auditChanges(ctx.root(), args.slug, changed);
      return { ok: true, changed };
    }
  };
}
async function validateUpdate(root, args) {
  if (!(await listProjects(root)).some((r) => r.slug === args.slug)) throw new Error("no such project: " + args.slug);
  if (args.name !== void 0 && (typeof args.name !== "string" || !args.name.trim() || args.name.trim().length > NAME_MAX)) throw new Error(`name must be 1-${NAME_MAX} chars`);
  if (args.description !== void 0 && (typeof args.description !== "string" || args.description.trim().length > DESCRIPTION_MAX)) throw new Error(`description too long (max ${DESCRIPTION_MAX})`);
  if (args.goal !== void 0 && (typeof args.goal !== "string" || args.goal.trim().length > GOAL_MAX)) throw new Error(`goal too long (max ${GOAL_MAX} chars)`);
  if (args.instructions !== void 0 && (typeof args.instructions !== "string" || args.instructions.length > INSTRUCTIONS_MAX)) throw new Error(instructionsTooLarge());
}
async function applyUpdate(root, args) {
  const changed = [];
  if (args.name !== void 0 || args.description !== void 0) {
    await renameProject(root, args.slug, { name: args.name, description: args.description });
    if (args.name !== void 0) changed.push("name");
    if (args.description !== void 0) changed.push("description");
  }
  if (args.goal !== void 0) {
    await setGoal(root, args.slug, args.goal);
    changed.push("goal");
  }
  if (args.instructions !== void 0) {
    await setInstructions(root, args.slug, args.instructions);
    changed.push("instructions");
  }
  if (args.pinned !== void 0) {
    if (!await setStarred(root, args.slug, args.pinned)) throw new Error("no such project: " + args.slug);
    changed.push("pinned");
  }
  if (args.archived !== void 0) {
    if (!await setArchived(root, args.slug, args.archived)) throw new Error("no such project: " + args.slug);
    changed.push("archived");
  }
  return changed;
}
var AUDIT_ACTION_FOR_FIELD = { name: "rename", description: "rename", pinned: "star", archived: "archive" };
function auditChanges(root, slug, changed) {
  for (const action of new Set(changed.map((field) => AUDIT_ACTION_FOR_FIELD[field] ?? field))) auditTool(root, action, slug);
}

// src/tools/buildTools.ts
var READ_SHARED = /* @__PURE__ */ new Set(["projects_read", "projects_search_knowledge"]);
function buildTools(rootArg, liveCwds2 = () => []) {
  const root = () => {
    const r = typeof rootArg === "function" ? rootArg() : rootArg;
    if (r === null) throw new Error("no projects access for this chat (outside the per-user projects scope)");
    return r;
  };
  const target = async (ref) => ref.includes(":") && sharingOn() ? resolveShared(userOfRoot(root()), ref) : { root: root(), slug: ref };
  const ctx = { root, target, liveCwds: liveCwds2 };
  const tools = [
    createListProjectsTool(ctx),
    createCreateProjectTool(ctx),
    createReadProjectTool(ctx),
    createUpdateProjectTool(ctx),
    createSearchKnowledgeTool(ctx),
    createAddKnowledgeTool(ctx),
    createAddNoteTool(ctx),
    createSetMemoryTool(ctx),
    createDeleteProjectTool(ctx)
  ];
  return tools.map(refuseSharedProjects);
}
function refuseSharedProjects(tool) {
  if (READ_SHARED.has(tool.name)) return tool;
  const run = tool.execute;
  tool.execute = async (args) => {
    if (typeof args?.slug === "string" && args.slug.includes(":")) throw new ReadOnlyError();
    return run(args);
  };
  return tool;
}

// src/plugin/registerAgentTools.ts
function registerAgentTools(ctx, root) {
  if (!ctx.on || !ctx.agents) return;
  const registerFor = (agent) => {
    for (const tool of buildTools(() => rootForCwd(agent.session?.header?.cwd, root), () => liveCwds(ctx.agents))) {
      ctx.effect(
        () => agent.ctx.tools.register(tool),
        `deep-projects.tool.${tool.name}`
      );
    }
  };
  ctx.on("agent/created", ({ agent }) => registerFor(agent));
  try {
    for (const agent of ctx.agents.roots?.() ?? []) registerFor(agent);
  } catch {
  }
}

// src/uploads/knowledgeUpload.ts
import { mkdir as mkdir6 } from "node:fs/promises";
import { dirname as dirname8, join as join20 } from "node:path";

// src/uploads/pieceUpload.ts
import { createWriteStream } from "node:fs";
import { open, readFile as readFile5, rename as rename4, rm as rm8, stat as stat9, truncate, writeFile as writeFile3 } from "node:fs/promises";
import { basename as basename5, dirname as dirname6, join as join18 } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

// src/uploads/activeUploads.ts
var activeParts = /* @__PURE__ */ new Map();
function pruneParts() {
  const now = Date.now();
  for (const [k, v] of activeParts) if (now - v.at > 9e4) activeParts.delete(k);
}

// src/uploads/unpackZip.ts
import { rm as rm7, stat as stat8 } from "node:fs/promises";
async function unpackZip(dest, root) {
  const { execFile: execFile2 } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const run = promisify(execFile2);
  const out = dest.slice(0, -4);
  try {
    const { stdout } = await run("python3", ["-c", "import sys,zipfile;print(sum(i.file_size for i in zipfile.ZipFile(sys.argv[1]).infolist()))", dest]);
    const unpacked = Number(stdout.trim());
    if (!Number.isFinite(unpacked)) throw new Error("cannot read zip");
    checkFileSize(unpacked);
    await checkQuota(root, unpacked - (await stat8(dest)).size);
    await run("python3", ["-m", "zipfile", "-e", dest, out]);
  } catch (e) {
    await rm7(out, { recursive: true, force: true });
    throw e;
  } finally {
    await rm7(dest, { force: true });
    invalidateUsage(root);
  }
}

// src/uploads/uploadLock.ts
var partLocks = /* @__PURE__ */ new Map();
function withLock(key, fn) {
  const run = (partLocks.get(key) ?? Promise.resolve()).then(fn);
  const tail = run.then(() => void 0, () => void 0);
  partLocks.set(key, tail);
  void tail.then(() => {
    if (partLocks.get(key) === tail) partLocks.delete(key);
  });
  return run;
}

// src/uploads/pieceUpload.ts
var partFileFor = (dest) => join18(dirname6(dest), `.parts-${basename5(dest)}`);
var badBody = (error) => json({ ok: false, code: "badBody", error }, 400);
async function pieceUpload(request, dest, q, slug, name, root) {
  const total = Number(q.get("total"));
  const chunk = Number(q.get("chunk"));
  const v = q.get("v") ?? "";
  const invalid = await validatePieceRequest(q, total, chunk, root, partFileFor(dest));
  if (invalid) return invalid;
  const part = partFileFor(dest);
  const upload = {
    request,
    q,
    dest,
    part,
    mapFile: part + ".json",
    slug,
    name,
    root,
    total,
    chunk,
    v,
    pieceCount: Math.ceil(total / chunk)
  };
  if (q.get("status") !== null) return json({ ok: true, got: (await withLock(part, () => ensurePartMap(upload))).got });
  if (q.get("idx") !== null) {
    const failed = await receivePiece(upload, Number(q.get("idx")));
    if (failed) return failed;
  }
  if (q.get("finish") !== null) return finishPieces(upload);
  return json({ ok: true, done: false });
}
async function validatePieceRequest(q, total, chunk, root, part) {
  if (!Number.isInteger(total) || total < 1 || !Number.isInteger(chunk) || chunk < 1 || chunk > 256 * 1024 * 1024) {
    return badBody("bad total/chunk");
  }
  const pieceMax = limits().pieceBytes;
  if (pieceMax && chunk > pieceMax) return badBody(`chunk too large (max ${pieceMax})`);
  const finishOnly = q.get("finish") !== null && q.get("idx") === null;
  if (!finishOnly) checkFileSize(total);
  pruneParts();
  if (q.get("idx") !== null) await reserve(root, part, Math.max(0, total - await stat9(part).then((s) => s.size, () => 0)), true);
  return null;
}
async function ensurePartMap(u) {
  try {
    const m2 = JSON.parse(await readFile5(u.mapFile, "utf8"));
    if (m2.total === u.total && m2.chunk === u.chunk && m2.v === u.v && Array.isArray(m2.got)) return m2;
  } catch {
  }
  await rm8(u.part, { force: true });
  const m = { total: u.total, chunk: u.chunk, v: u.v, got: [] };
  await writeFile3(u.mapFile, JSON.stringify(m));
  return m;
}
async function receivePiece(u, idx) {
  if (!Number.isInteger(idx) || idx < 0 || idx >= u.pieceCount) return badBody("bad idx");
  if (!u.request.body) return badBody("empty body");
  const expected = Math.min(u.chunk, u.total - idx * u.chunk);
  await withLock(u.part, async () => {
    await ensurePartMap(u);
    await (await open(u.part, "a")).close();
  });
  const ws = createWriteStream(u.part, { flags: "r+", start: idx * u.chunk });
  await pipeline(Readable.fromWeb(u.request.body), capStream(expected, "piece"), ws);
  invalidateUsage(u.root);
  if (ws.bytesWritten !== expected) {
    return json({ ok: false, code: "shortPiece", error: `piece ${idx}: ${ws.bytesWritten} of ${expected} bytes` }, 408);
  }
  await withLock(u.part, async () => {
    const m = await ensurePartMap(u);
    if (!m.got.includes(idx)) m.got.push(idx);
    await writeFile3(u.mapFile, JSON.stringify(m));
    activeParts.set(u.part, { slug: u.slug, name: u.name, got: m.got.length, n: u.pieceCount, total: u.total, chunk: u.chunk, at: Date.now(), root: u.root });
  });
  return null;
}
async function finishPieces(u) {
  const early = await withLock(u.part, () => assemblePieces(u));
  if (early) return early;
  if (/\.zip$/i.test(u.dest)) await unpackZip(u.dest, u.root);
  return json({ ok: true, done: true });
}
async function assemblePieces(u) {
  if (!await stat9(u.mapFile).then(() => true, () => false)) {
    const ok = await stat9(u.dest).then((s) => s.size === u.total, () => false) || /\.zip$/i.test(u.dest) && await stat9(u.dest.slice(0, -4)).then((s) => s.isDirectory(), () => false);
    return ok ? json({ ok: true, done: true }) : json({ ok: false, code: "incomplete", error: "nothing to finish" }, 409);
  }
  const m = await ensurePartMap(u);
  if (new Set(m.got).size !== u.pieceCount) {
    return json({ ok: false, code: "incomplete", got: m.got, error: `${m.got.length}/${u.pieceCount} pieces arrived` }, 409);
  }
  activeParts.delete(u.part);
  await truncate(u.part, u.total);
  await rename4(u.part, u.dest);
  await rm8(u.mapFile, { force: true });
  release(u.root, u.part);
  return null;
}

// src/uploads/streamedFileUpload.ts
import { createWriteStream as createWriteStream2 } from "node:fs";
import { createHash as createHash2, randomUUID } from "node:crypto";
import { rename as rename5, rm as rm9, stat as stat10 } from "node:fs/promises";
import { dirname as dirname7, join as join19 } from "node:path";
import { Readable as Readable2 } from "node:stream";
import { pipeline as pipeline2 } from "node:stream/promises";
async function streamedFileUpload(request, root, name, parts, dest) {
  if (!request.body) return json({ ok: false, code: "badBody", error: "empty body" }, 400);
  const q = parse(request);
  const chunked = q.get("offset") !== null;
  const offset = Number(q.get("offset") ?? 0);
  const total = Number(q.get("total") ?? 0);
  const key = randomUUID();
  const tmp = chunked ? join19(dirname7(dest), `.part-${createHash2("sha1").update(name).digest("hex").slice(0, 10)}-${parts[parts.length - 1]}`) : join19(dirname7(dest), `.upload-${randomUUID()}`);
  try {
    const lim = limits();
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (lim.pieceBytes && declared > lim.pieceBytes) return json({ ok: false, code: "badBody", error: `body too large (max ${lim.pieceBytes})` }, 400);
    if (chunked) checkFileSize(total);
    checkFileSize(chunked ? offset + declared : declared);
    await reserve(root, key, declared);
    if (chunked) {
      const mismatch = await checkChunkOffset(tmp, offset, total);
      if (mismatch) return mismatch;
    }
    await pipeline2(Readable2.fromWeb(request.body), meterStream(root, key, chunked ? offset : 0, declared), capStream(lim.pieceBytes, "body"), createWriteStream2(tmp, { flags: chunked && offset > 0 ? "a" : "w" }));
    invalidateUsage(root);
    release(root, key);
    if (chunked) {
      const size = (await stat10(tmp)).size;
      if (size < total) return json({ ok: true, name, done: false, size });
    }
    try {
      await checkQuota(root, 0);
    } catch (e) {
      await rm9(tmp, { force: true });
      throw e;
    }
    await rename5(tmp, dest);
    if (/\.zip$/i.test(dest)) await unpackZip(dest, root);
  } catch (error) {
    if (!chunked) await rm9(tmp, { force: true });
    if (error instanceof QuotaError) return quotaResponse(error);
    return fail(request, error, "uploadFailed", 500);
  } finally {
    release(root, key);
    invalidateUsage(root);
  }
  return json({ ok: true, name, done: true });
}
async function checkChunkOffset(tmp, offset, total) {
  if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(total) || total < 0) {
    return json({ ok: false, code: "badBody", error: "bad offset/total" }, 400);
  }
  const have = offset === 0 ? 0 : await stat10(tmp).then((st) => st.size, () => -1);
  if (have !== offset) return json({ ok: false, code: "offsetMismatch", size: Math.max(have, 0), error: "offset mismatch" }, 409);
  return null;
}

// src/uploads/knowledgeUpload.ts
async function knowledgeUpload(request, root) {
  const name = (parse(request).get("name") ?? "").trim();
  const parts = name.split("/");
  if (!validKnowledgeName(name)) {
    return json({ ok: false, code: "badName", error: "invalid file name" }, 400);
  }
  const slug = parse(request).get("slug");
  if (!(await listProjects(root)).some((r) => r.slug === slug)) {
    return json({ ok: false, code: "notFound", error: "no such project" }, 404);
  }
  const dest = join20(root, slug, "knowledge", ...parts);
  await mkdir6(dirname8(dest), { recursive: true });
  try {
    await assertInsideKnowledge(root, slug, dirname8(dest));
  } catch {
    return json({ ok: false, code: "badName", error: "invalid file name" }, 400);
  }
  if (parse(request).get("chunk") !== null) {
    try {
      return await pieceUpload(request, dest, parse(request), slug, name, root);
    } catch (error) {
      return error instanceof QuotaError ? quotaResponse(error) : fail(request, error, "uploadFailed", 500);
    } finally {
      invalidateUsage(root);
    }
  }
  return streamedFileUpload(request, root, name, parts, dest);
}

// src/routes/handlers/activeUploads.ts
async function handleActiveUploads(_request, root) {
  pruneParts();
  return json({ ok: true, uploads: [...activeParts.values()].filter((u) => u.root === root) });
}

// src/routes/requireValidSlug.ts
function rejectInvalidSlug(request) {
  const slug = parse(request).get("slug") ?? "";
  if (!isValidSlug(slug)) {
    return fail(request, new Error(`invalid slug ${JSON.stringify(slug)}`), "badSlug", 400);
  }
  return null;
}

// src/routes/handlers/archiveProject.ts
async function handleArchiveProject(request, root) {
  const bad = rejectInvalidSlug(request);
  if (bad) return bad;
  const body = await readJson(request);
  const project = await setArchived(root, parse(request).get("slug"), !!body.archived);
  if (!project) return json({ ok: false, code: "notFound", error: "no such project" }, 404);
  return json({ ok: true, project });
}

// src/routes/handlers/chatAssignments.ts
async function handleListAssignments(_request, root) {
  return json({ ok: true, assignments: await listChatProjects(root) });
}
async function handlePruneAssignments(request, root) {
  const body = await readJson(request, 1024 * 1024);
  if (!Array.isArray(body.live) || body.live.some((id) => typeof id !== "string" || !id)) {
    return json({ ok: false, code: "badBody", error: "live: array of session ids required" }, 400);
  }
  await pruneChatProjects(root, body.live);
  return json({ ok: true });
}

// src/routes/handlers/createProject.ts
import { join as join21 } from "node:path";
async function handleCreateProject(request, root) {
  const body = await readJson(request);
  const invalid = validateCreateBody(body);
  if (invalid) return invalid;
  const name = body.name.trim();
  const description = (body.description ?? "").trim();
  try {
    const project = await createProject(root, name, description);
    return json({ ok: true, project: { ...project, path: join21(root, project.slug) } });
  } catch (error) {
    return error instanceof QuotaError ? quotaResponse(error) : fail(request, error, "internalError", 500);
  }
}
function validateCreateBody(body) {
  if (typeof body.name !== "string" || body.description !== void 0 && typeof body.description !== "string") {
    return json({ ok: false, code: "badName", error: "name and description must be strings" }, 400);
  }
  const name = body.name.trim();
  if (!name || name.length > 60) {
    return json({ ok: false, code: "badName", error: "name required (1-60 chars)" }, 400);
  }
  if ((body.description ?? "").trim().length > 500) {
    return json({ ok: false, code: "badName", error: "description too long (max 500)" }, 400);
  }
  return null;
}

// src/routes/handlers/deleteKnowledge.ts
async function handleDeleteKnowledge(request, root) {
  const bad = rejectInvalidSlug(request);
  if (bad) return bad;
  const name = parse(request).get("name") ?? "";
  if (!validKnowledgeName(name)) {
    return json({ ok: false, code: "badName", error: "invalid file name" }, 400);
  }
  try {
    await deleteKnowledge(root, parse(request).get("slug"), name);
    return json({ ok: true });
  } catch (error) {
    return fail(request, error, "notFound", 404);
  }
}

// src/routes/handlers/deleteProject.ts
function handleDeleteProject(deps) {
  return async (request, root) => {
    const bad = rejectInvalidSlug(request);
    if (bad) return bad;
    try {
      const q = parse(request);
      const n = chatsInProject(liveCwds(deps.agents), root, q.get("slug"));
      if (n > 0 && q.get("force") !== "1") {
        return json({ ok: false, code: "inUse", error: `${n} chat(s) are working inside this project`, chats: n }, 409);
      }
      await deleteProject(root, q.get("slug"));
      return json({ ok: true });
    } catch (error) {
      return fail(request, error, "notFound", 404);
    }
  };
}

// src/routes/handlers/listProjects.ts
import { readdir as readdir8 } from "node:fs/promises";
import { join as join22 } from "node:path";
async function handleListProjects(_request, root) {
  const projects = await listProjectsWithPaths(root);
  gcRootLazy(root, (e) => console.error("[deep-projects] gc failed", e));
  const me = sharingOn() ? userOfRoot(root) : null;
  return json({
    ok: true,
    projects,
    usage: await usageInfo(root, projects.length),
    ...sharingOn() ? { sharing: true } : {},
    ...me ? { shared: await sharedWithMe(me) } : {}
  });
}
async function listProjectsWithPaths(root) {
  const records = await listProjects(root);
  return Promise.all(records.map(async (r) => {
    let fileCount = 0;
    try {
      fileCount = (await readdir8(join22(root, r.slug, "knowledge"))).length;
    } catch {
    }
    return { ...r, path: join22(root, r.slug), fileCount };
  }));
}

// src/routes/handlers/moveChat.ts
import { dirname as dirname9, join as join23 } from "node:path";
async function handleMove(ctx, request, root) {
  const body = await readJson(request);
  const agent = typeof body.sessionId === "string" ? ctx.agents?.get(body.sessionId) : void 0;
  if (!agent) return json({ ok: false, code: "notLoaded", error: "chat is not loaded" }, 409);
  let reqRoot;
  try {
    reqRoot = rootForRequest(request, root);
  } catch {
    return json({ ok: false, code: "forbidden", error: "invalid user" }, 403);
  }
  if (reqRoot !== root && rootForCwd(agent.session.header?.cwd, root) !== reqRoot) {
    return json({ ok: false, code: "forbidden", error: "not your chat" }, 403);
  }
  if (body.slug && !isValidSlug(body.slug)) return json({ ok: false, code: "badSlug", error: "invalid slug" }, 400);
  const target = moveTargetDirectory(ctx, agent, body.slug, reqRoot, root);
  try {
    let cwd = "";
    await agent.runMaintenance(async (signal) => {
      cwd = await ctx.workingDirectory.set(agent, target, signal);
    });
    await setChatProject(reqRoot, body.sessionId, body.slug ?? null).catch(() => {
    });
    return json({ ok: true, cwd });
  } catch (error) {
    return fail(request, error, "busy", 409);
  }
}
function moveTargetDirectory(ctx, agent, slug, reqRoot, root) {
  if (slug) return join23(reqRoot, slug);
  const original = agent.session.header?.cwd;
  const inProjects = !original || original === reqRoot || original.startsWith(reqRoot + "/");
  return inProjects ? reqRoot !== root ? dirname9(reqRoot) : ctx.workingDirectory.defaultDirectory : original;
}

// src/routes/handlers/projectDetail.ts
import { join as join24 } from "node:path";
async function handleProjectDetail(request, root) {
  const bad = rejectInvalidSlug(request);
  if (bad) return bad;
  const slug = parse(request).get("slug");
  const project = await getProject(root, slug);
  if (!project) return json({ ok: false, code: "notFound", error: "no such project" }, 404);
  return json({ ok: true, project: { ...project, path: join24(root, slug) } });
}

// src/routes/handlers/projectMembers.ts
async function handleProjectMembers(request, root) {
  const bad = rejectInvalidSlug(request);
  if (bad) return bad;
  if (!sharingOn()) return json({ ok: false, code: "sharingOff", error: "sharing is not enabled" }, 403);
  const slug = parse(request).get("slug");
  if (!await getProject(root, slug)) return json({ ok: false, code: "notFound", error: "no such project" }, 404);
  if (request.method === "GET") return json({ ok: true, members: await readMembers(root, slug) });
  const body = await readJson(request);
  if (typeof body.user !== "string" || body.role !== "read" && body.role !== null) {
    return json({ ok: false, code: "badBody", error: "user and role ('read' or null) required" }, 400);
  }
  try {
    return json({ ok: true, members: await setMember(root, slug, body.user, body.role) });
  } catch (error) {
    return fail(request, error, "badBody", 400);
  }
}

// src/routes/handlers/projectNotes.ts
async function handleProjectNotes(request, root) {
  const bad = rejectInvalidSlug(request);
  if (bad) return bad;
  const slug = parse(request).get("slug");
  if (request.method === "POST") {
    const body = await readJson(request);
    if (typeof body.text !== "string") return json({ ok: false, code: "badText", error: "text required" }, 400);
    try {
      return json({ ok: true, notes: await setNotes(root, slug, body.text) });
    } catch (error) {
      return fail(request, error, "badText", 400);
    }
  }
  try {
    return json({ ok: true, notes: await readNotes(root, slug) });
  } catch (error) {
    return fail(request, error, "notFound", 404);
  }
}
async function handleAppendNote(request, root) {
  const bad = rejectInvalidSlug(request);
  if (bad) return bad;
  const body = await readJson(request);
  if (typeof body.text !== "string" || !body.text.trim()) {
    return json({ ok: false, code: "badText", error: "text required" }, 400);
  }
  try {
    const notes = await appendNote(root, parse(request).get("slug"), body.text);
    return json({ ok: true, notes });
  } catch (error) {
    return fail(request, error, "badText", 400);
  }
}

// src/routes/handlers/renameProject.ts
async function handleRenameProject(request, root) {
  const bad = rejectInvalidSlug(request);
  if (bad) return bad;
  const body = await readJson(request);
  const invalid = validateRenameBody(body);
  if (invalid) return invalid;
  const name = body.name === void 0 ? void 0 : body.name.trim();
  try {
    const project = await renameProject(root, parse(request).get("slug"), {
      name,
      description: typeof body.description === "string" ? body.description : void 0
    });
    if (typeof body.goal === "string") await setGoal(root, parse(request).get("slug"), body.goal);
    return json({ ok: true, project });
  } catch (error) {
    return fail(request, error, "notFound", 404);
  }
}
function validateRenameBody(body) {
  if (body.name !== void 0 && typeof body.name !== "string") {
    return json({ ok: false, code: "badName", error: "name must be a string" }, 400);
  }
  const name = body.name === void 0 ? void 0 : body.name.trim();
  if (name !== void 0 && (!name || name.length > 60)) {
    return json({ ok: false, code: "badName", error: "name required (1-60 chars)" }, 400);
  }
  if (typeof body.description === "string" && body.description.length > 500) {
    return json({ ok: false, code: "badName", error: "description too long (max 500)" }, 400);
  }
  if (typeof body.goal === "string" && body.goal.trim().length > 2e3) {
    return json({ ok: false, code: "goalTooLong", error: "goal too long (max 2000)" }, 400);
  }
  return null;
}

// src/routes/handlers/setInstructions.ts
async function handleSetInstructions(request, root) {
  const bad = rejectInvalidSlug(request);
  if (bad) return bad;
  let body = {};
  try {
    body = await readJson(request, INSTRUCTIONS_MAX * 4);
  } catch (e) {
    if (e instanceof BodyTooLargeError) return json({ ok: false, code: "bodyTooLarge", error: instructionsTooLarge() }, 413);
    throw e;
  }
  if (typeof body.text !== "string") {
    return json({ ok: false, code: "badText", error: "text required" }, 400);
  }
  if (body.text.length > INSTRUCTIONS_MAX) {
    return json({ ok: false, code: "bodyTooLarge", error: instructionsTooLarge() }, 413);
  }
  try {
    await setInstructions(root, parse(request).get("slug"), body.text);
    return json({ ok: true });
  } catch (error) {
    return fail(request, error, "notFound", 404);
  }
}

// src/routes/handlers/starProject.ts
async function handleStarProject(request, root) {
  const bad = rejectInvalidSlug(request);
  if (bad) return bad;
  const body = await readJson(request);
  try {
    const project = await setStarred(root, parse(request).get("slug"), !!body.starred);
    if (!project) return json({ ok: false, code: "notFound", error: "no such project" }, 404);
    return json({ ok: true, project });
  } catch (error) {
    return fail(request, error, "internalError", 500);
  }
}

// src/routes/handlers/uploadKnowledge.ts
async function handleUploadKnowledge(request, root) {
  const bad = rejectInvalidSlug(request);
  if (bad) return bad;
  return knowledgeUpload(request, root);
}

// src/routes/routeTable.ts
var API = "/api/deep-projects";
function routeTable(deps) {
  return [
    { path: `${API}/list`, methods: ["GET"], handle: handleListProjects },
    { path: `${API}/create`, methods: ["POST"], handle: handleCreateProject },
    { path: `${API}/detail`, methods: ["GET"], handle: handleProjectDetail },
    { path: `${API}/rename`, methods: ["POST"], handle: handleRenameProject },
    { path: `${API}/star`, methods: ["POST"], handle: handleStarProject },
    { path: `${API}/archive`, methods: ["POST"], handle: handleArchiveProject },
    { path: `${API}/instructions`, methods: ["POST"], handle: handleSetInstructions },
    // Owner-only member list: GET lists, POST {user, role:'read'|null} adds/removes.
    { path: `${API}/share`, methods: ["GET", "POST"], handle: handleProjectMembers },
    { path: `${API}/delete`, methods: ["POST"], handle: handleDeleteProject(deps) },
    { path: `${API}/uploads`, methods: ["GET"], handle: handleActiveUploads },
    { path: `${API}/knowledge-upload`, methods: ["POST"], handle: handleUploadKnowledge },
    // Project memory (AGENTS.local.md): GET reads, POST replaces the body.
    { path: `${API}/notes`, methods: ["GET", "POST"], handle: handleProjectNotes },
    { path: `${API}/note`, methods: ["POST"], handle: handleAppendNote },
    { path: `${API}/assignments`, methods: ["GET"], handle: handleListAssignments },
    { path: `${API}/assignments-prune`, methods: ["POST"], handle: handlePruneAssignments },
    { path: `${API}/knowledge-delete`, methods: ["POST"], handle: handleDeleteKnowledge },
    // Chat -> project move: needs dsh ctx, so only when the working-directory service exists.
    // ownRoot: handleMove resolves the (per-user) root itself, after its own chat check.
    ...deps.workingDirectory ? [{
      path: `${API}/move`,
      methods: ["POST"],
      ownRoot: true,
      handle: (request, root) => handleMove(deps, request, root)
    }] : []
  ];
}
function buildRoutes(root) {
  return routeTable({ base: root }).map((r) => ({ ...r, handle: (request, r2 = root) => r.handle(request, r2) }));
}

// src/routes/sharedProjectRoute.ts
var SHARED_READ = /* @__PURE__ */ new Set(["/api/deep-projects/detail", "/api/deep-projects/notes"]);
async function handleSharedProjectRoute(request, route, myRoot) {
  let t;
  try {
    t = await resolveShared(userOfRoot(myRoot), parse(request).get("slug"));
  } catch (e) {
    if (e instanceof NotSharedError) return json({ ok: false, code: "notFound", error: "no such project" }, 404);
    throw e;
  }
  if (request.method !== "GET" || !SHARED_READ.has(route.path)) {
    return json({ ok: false, code: "readOnly", error: "read-only: this is a shared project you can only read" }, 403);
  }
  const url = new URL(request.url);
  url.searchParams.set("slug", t.slug);
  const res = await route.handle(new Request(url, { method: "GET", headers: request.headers }), t.root);
  const out = await res.clone().json().catch(() => null);
  if (!out?.project) return res;
  const { path: _p, ...project } = out.project;
  return json({ ...out, project: { ...project, ref: `${t.owner}:${t.slug}`, owner: t.owner, role: "read" } }, res.status);
}

// src/routes/dispatch.ts
async function dispatch(request, route, root) {
  try {
    if (!route.ownRoot && sharingOn() && (new URL(request.url).searchParams.get("slug") ?? "").includes(":")) {
      return await handleSharedProjectRoute(request, route, rootForRequest(request, root));
    }
    const peek = peekBody(request);
    const res = await route.handle(request, route.ownRoot ? root : rootForRequest(request, root));
    await auditRoute(request, res, peek);
    return res;
  } catch (error) {
    if (error instanceof BodyTooLargeError) return json({ ok: false, code: "bodyTooLarge", error: "request body too large" }, 413);
    if (error instanceof InvalidUserError) {
      return json({ ok: false, code: "forbidden", error: "invalid user" }, 403);
    }
    return fail(request, error, "internalError", 500);
  }
}

// src/plugin/registerRoutes.ts
function registerRoutes(ctx, root) {
  if (!ctx.connection?.fetch?.register) return;
  const deps = { agents: ctx.agents, workingDirectory: ctx.workingDirectory, base: root };
  for (const route of routeTable(deps)) {
    ctx.effect(
      () => ctx.connection.fetch.register({
        path: route.path,
        methods: route.methods,
        requestBody: "buffered",
        fetch: (request) => dispatch(request, route, root)
      }),
      `deep-projects.route${route.path}`
    );
  }
}

// node_modules/dsh-update-kit/src/host/index.js
import { randomUUID as randomUUID2 } from "node:crypto";

// node_modules/dsh-update-kit/src/host/mode.js
import { readFileSync } from "node:fs";
var readCgroup = () => {
  try {
    return readFileSync("/proc/self/cgroup", "utf8");
  } catch {
    return "";
  }
};
function detectRestartMode({
  platform = process.platform,
  env = process.env,
  argv = process.argv,
  versions = process.versions,
  cgroup = platform === "linux" ? readCgroup() : "",
  execve = typeof process.execve === "function"
} = {}) {
  if (versions.electron) return { mode: null, reason: "desktop app" };
  const randomPort = argv.some((a, i) => a === "--port=0" || a === "--port" && argv[i + 1] === "0");
  if (randomPort) return { mode: null, reason: "random port" };
  const unit = platform === "linux" && env.INVOCATION_ID ? /([^/\s]+\.service)\s*$/m.exec(cgroup)?.[1] : void 0;
  if (unit) return { mode: "systemd", unit, user: /user@|\/user\.slice\//.test(cgroup) };
  if (execve && platform !== "win32") return { mode: "in-place" };
  return { mode: null, reason: "no restart method on this platform" };
}

// node_modules/dsh-update-kit/src/host/perform.js
import { execFile } from "node:child_process";
var DELAY_MS = 300;
function performRestart(how, { run = execFile, execve = (...a) => process.execve(...a), later = setTimeout } = {}) {
  if (how.mode === "systemd") {
    const scope = how.user ? ["--user"] : [];
    const args = [...scope, "--on-active=1", "--timer-property=AccuracySec=100ms", "systemctl", ...scope, "restart", how.unit];
    return new Promise((resolve5) => run(
      "systemd-run",
      args,
      { timeout: 1e4 },
      (err, _out, stderr) => resolve5(err ? { ok: false, error: (stderr || err.message).trim() } : { ok: true })
    ));
  }
  if (how.mode === "in-place") {
    later(() => execve(process.execPath, [process.execPath, ...process.execArgv, ...process.argv.slice(1)], process.env), DELAY_MS);
    return Promise.resolve({ ok: true });
  }
  return Promise.resolve({ ok: false, error: "restart is not supported here" });
}

// node_modules/dsh-update-kit/src/host/index.js
var RESTART_PATH = "/api/dsh-update-kit/restart";
var OWNER = /* @__PURE__ */ Symbol.for("dsh-update-kit.host");
var BOOT = randomUUID2();
var json2 = (status, body) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
async function handleRestart(request, { detect = detectRestartMode, perform = performRestart } = {}) {
  const how = detect();
  if (request.method === "GET") return json2(200, { supported: how.mode !== null, mode: how.mode, boot: BOOT });
  if (how.mode === null) return json2(409, { ok: false, error: `restart is not supported (${how.reason})` });
  const result = await perform(how);
  return result.ok ? json2(202, { ok: true, boot: BOOT }) : json2(500, result);
}
function registerUpdateHost(ctx) {
  if (globalThis[OWNER]) return () => {
  };
  globalThis[OWNER] = true;
  ctx.inject(["connection"], (c) => c.effect(() => c.connection.fetch.register({
    path: RESTART_PATH,
    methods: ["GET", "POST"],
    requestBody: "buffered",
    fetch: handleRestart
  }), "dsh-update-kit: restart route"));
  return () => {
    delete globalThis[OWNER];
  };
}

// src/index.ts
var inject = ["connection", "agents", "workingDirectory"];
function apply(ctx) {
  ctx.effect(() => registerUpdateHost(ctx), "deep-projects: update restart route");
  const root = projectsRoot();
  console.log(`deep-projects: projects root ${root}`);
  registerRoutes(ctx, root);
  registerAgentTools(ctx, root);
}
export {
  DESCRIPTION_MAX,
  GOAL_MAX,
  INSTRUCTIONS_MAX,
  InvalidUserError,
  MEMORY_HEADER,
  NAME_MAX,
  USER_NAME_RE,
  activeParts,
  appendNote,
  apply,
  assertInsideKnowledge,
  buildRoutes,
  buildTools,
  createProject,
  deleteKnowledge,
  deleteProject,
  dispatch,
  gcRoot,
  gcRootLazy,
  getProject,
  handleMove,
  importKnowledge,
  inject,
  instructionsTooLarge,
  isValidSlug,
  listChatProjects,
  listProjects,
  loadState,
  pruneChatProjects,
  pruneParts,
  readGoal,
  readNotes,
  renameProject,
  rootForCwd,
  rootForRequest,
  routeTable,
  searchKnowledge,
  setArchived,
  setChatProject,
  setGoal,
  setInstructions,
  setNotes,
  setStarred,
  slugify,
  snapshotFile,
  validKnowledgeName,
  withRootLock
};
