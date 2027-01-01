// src/search/searchWorker.ts
import { parentPort, workerData } from "node:worker_threads";

// src/search/tokenizer.ts
var CJK_RUN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu;
var tokens = (s, query2 = false) => {
  const out = s.replace(CJK_RUN, " ").toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [];
  for (const run of s.match(CJK_RUN) ?? []) {
    const cs = [...run];
    if (!query2 || cs.length === 1) out.push(...cs);
    for (let i = 0; i + 2 <= cs.length; i++) out.push(cs[i] + cs[i + 1]);
  }
  return out;
};

// src/search/rankChunks.ts
function rankChunks(files, query2, limit2) {
  const q = [...new Set(tokens(query2, true))];
  const all = files.flatMap((f) => f.chunks.map((c) => ({ file: f.path, c, tf: new Map(c.tf) })));
  const N = all.length || 1;
  const avg = all.reduce((a, x) => a + x.c.len, 0) / N || 1;
  const idf = new Map(q.map((w) => {
    const df = all.filter((x) => x.tf.has(w)).length;
    return [w, Math.log(1 + (N - df + 0.5) / (df + 0.5))];
  }));
  return all.map((x) => {
    let score = 0;
    for (const w of q) {
      const f = x.tf.get(w) ?? 0;
      if (f) score += idf.get(w) * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * x.c.len / avg));
    }
    return { file: x.file, chunk: x.c.n, score: Math.round(score * 100) / 100, text: x.c.text };
  }).filter((h) => h.score > 0).sort((a, b) => b.score - a.score).slice(0, limit2);
}

// src/search/refreshIndex.ts
import { mkdir, readFile as readFile2, rename, stat, writeFile } from "node:fs/promises";
import { join as join3 } from "node:path";

// src/files/listFilesRecursively.ts
import { readdir } from "node:fs/promises";
import { join } from "node:path";
async function listFilesRecursively(dir, rel = "") {
  const out = [];
  for (const e of await readdir(join(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...await listFilesRecursively(dir, r));
    else if (e.isFile()) out.push(r);
  }
  return out;
}

// src/search/documentText.ts
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
var SEARCHABLE_EXTENSIONS = /* @__PURE__ */ new Set([".md", ".txt", ".rst", ".tex", ".html", ".htm", ".org", ".pdf"]);
var PDF_MAX_BUFFER = 64 * 1024 * 1024;
var MAX_TEXT = 20 * 1024 * 1024;
var pdfToText = (src) => new Promise((res, rej) => execFile("pdftotext", ["-layout", src, "-"], { maxBuffer: PDF_MAX_BUFFER, timeout: 5e4, killSignal: "SIGKILL" }, (e, out) => e ? rej(/maxBuffer/.test(e.message) ? new Error("pdf text larger than 64 MB") : e) : res(out)));
async function readDocumentText(src, path) {
  const text = path.toLowerCase().endsWith(".pdf") ? await pdfToText(src) : await readFile(src, "utf8");
  return text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text;
}

// src/search/indexFile.ts
import { join as join2 } from "node:path";

// src/search/chunkText.ts
var CHUNK = 1e3;
var OVERLAP = 200;
function chunkText(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    let end = Math.min(i + CHUNK, text.length);
    if (end < text.length) {
      const ws = text.slice(i + CHUNK - 100, end).search(/\s\S*$/);
      if (ws >= 0) end = i + CHUNK - 100 + ws;
    }
    out.push(text.slice(i, end));
    if (end >= text.length) break;
    let next = Math.max(end - OVERLAP, i + 1);
    const sp = text.slice(next, end).search(/\s/);
    if (sp >= 0) next += sp + 1;
    i = next;
  }
  return out;
}

// src/search/indexFile.ts
async function indexFile(kdir, path, size, mtimeMs) {
  const ent = { path, size, mtimeMs, chunks: [] };
  try {
    const text = await readDocumentText(join2(kdir, path), path);
    ent.chunks = chunkText(text).map((t, n) => {
      const tf = /* @__PURE__ */ new Map();
      const tk = tokens(t);
      for (const w of tk) tf.set(w, (tf.get(w) ?? 0) + 1);
      return { n, text: t, tf: [...tf], len: tk.length };
    });
  } catch (e) {
    ent.error = `pdftotext/read failed: ${e.message}`;
  }
  return ent;
}

// src/search/refreshIndex.ts
var MAX_FILE_BYTES = 200 * 1024 * 1024;
async function loadSavedEntries(indexPath) {
  try {
    const saved = JSON.parse(await readFile2(indexPath, "utf8"));
    if (saved.v === 4) return new Map(saved.files.map((f) => [f.path, f]));
  } catch {
  }
  return /* @__PURE__ */ new Map();
}
async function saveIndex(indexDir, indexPath, files, maxIndexBytes2) {
  await mkdir(indexDir, { recursive: true });
  const data = JSON.stringify({ v: 4, files });
  if (Buffer.byteLength(data) > maxIndexBytes2) return;
  const tmp = `${indexPath}.${process.pid}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, indexPath);
}
async function refreshIndex(root2, slug2, maxIndexBytes2) {
  const kdir = join3(root2, slug2, "knowledge");
  const indexDir = join3(root2, slug2, ".index");
  const indexPath = join3(indexDir, "search.v1.json");
  const old = await loadSavedEntries(indexPath);
  let names = [];
  try {
    names = await listFilesRecursively(kdir);
  } catch {
  }
  const files = [];
  const skipped = [];
  let reindexed = 0;
  for (const f of names) {
    const dot = f.lastIndexOf(".");
    const ext = dot < 0 ? "" : f.slice(dot).toLowerCase();
    if (!SEARCHABLE_EXTENSIONS.has(ext)) {
      skipped.push(`${f}: not a searchable document (analyse it with code)`);
      continue;
    }
    const st = await stat(join3(kdir, f));
    if (st.size > MAX_FILE_BYTES) {
      skipped.push(`${f}: larger than 200 MB`);
      continue;
    }
    let ent = old.get(f);
    if (!ent || ent.error || ent.size !== st.size || ent.mtimeMs !== st.mtimeMs) {
      ent = await indexFile(kdir, f, st.size, st.mtimeMs);
      reindexed++;
      if (reindexed % 10 === 0) {
        files.push(ent);
        await saveIndex(indexDir, indexPath, files, maxIndexBytes2);
        files.pop();
      }
    }
    if (ent.error) skipped.push(`${f}: ${ent.error}`);
    files.push(ent);
  }
  if (reindexed || files.length !== old.size) await saveIndex(indexDir, indexPath, files, maxIndexBytes2);
  return { files, skipped, reindexed };
}

// src/search/searchKnowledgeFiles.ts
async function search(root2, slug2, query2, limit2 = 5, maxIndexBytes2 = Infinity) {
  const { files, skipped, reindexed } = await refreshIndex(root2, slug2, maxIndexBytes2);
  const hits = rankChunks(files, query2, limit2);
  return { hits, skipped: { count: skipped.length, examples: skipped.slice(0, 3) }, reindexed };
}

// src/search/searchWorker.ts
var { root, slug, query, limit, maxIndexBytes } = workerData;
search(root, slug, query, limit, maxIndexBytes).then(
  (r) => parentPort.postMessage({ ok: true, r }),
  (e) => parentPort.postMessage({ ok: false, error: e.message })
);
