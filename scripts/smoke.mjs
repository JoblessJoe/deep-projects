import { strict as assert } from 'node:assert'
import { mkdtemp, writeFile, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const mod = await import('../lib/index.js')
const root = await mkdtemp(join(tmpdir(), 'projtest-'))
const routes = {}
mod.buildRoutes(root).forEach((r) => { routes[r.path] = r })
console.log('routes:', Object.keys(routes).join('\n'))

const mkReq = (url, init = {}) => new Request('http://test' + url, {
  body: init.body ? (typeof init.body === 'string' ? new TextEncoder().encode(init.body) : new Uint8Array(init.body)) : undefined,
  method: init.method ?? 'GET',
  headers: init.body ? { 'content-type': 'application/octet-stream' } : {},
})
const call = async (path, url, init) => {
  const r = routes[path]; assert(r, 'missing route ' + path)
  const res = await r.handle(mkReq(url, init))
  const body = await res.json()
  return { status: res.status, body }
}

// 1. create
let r = await call('/api/deep-projects/create', '/api/deep-projects/create',
  { method: 'POST', body: JSON.stringify({ name: 'My Test', description: 'hello' }) })
assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.ok, true, JSON.stringify(r.body))
assert.equal(r.body.project.name, 'My Test')
const slug = r.body.project.slug
console.log('created', slug, 'path', r.body.project.path)

// 2. list
r = await call('/api/deep-projects/list', '/api/deep-projects/list')
assert.equal(r.body.projects.length, 1)
assert.ok(r.body.projects[0].path.endsWith(slug))
assert.equal(typeof r.body.projects[0].fileCount, 'number')

// 3. detail
r = await call('/api/deep-projects/detail', '/api/deep-projects/detail?slug=' + slug)
assert.equal(r.body.ok, true)
assert.ok(typeof r.body.project.instructions === 'string' && r.body.project.instructions.length > 0)
assert.ok(Array.isArray(r.body.project.knowledge))
assert.ok(r.body.project.path.endsWith(slug))

// 4. instructions
r = await call('/api/deep-projects/instructions', '/api/deep-projects/instructions?slug=' + slug,
  { method: 'POST', body: JSON.stringify({ text: '# Test\nrules' }) })
assert.equal(r.body.ok, true)
r = await call('/api/deep-projects/detail', '/api/deep-projects/detail?slug=' + slug)
assert.equal(r.body.project.instructions, '# Test\nrules')
// AGENTS.md on disk:
const onDisk = await readFile(join(root, slug, 'AGENTS.md'), 'utf8')
assert.equal(onDisk, '# Test\nrules')

// 5. knowledge upload (raw binary)
const bytes = new TextEncoder().encode('knowledge content 123')
r = await call('/api/deep-projects/knowledge-upload',
  '/api/deep-projects/knowledge-upload?slug=' + slug + '&name=spec.txt',
  { method: 'POST', body: bytes })
assert.equal(r.body.ok, true); assert.equal(r.body.name, 'spec.txt')
r = await call('/api/deep-projects/detail', '/api/deep-projects/detail?slug=' + slug)
assert.equal(r.body.project.knowledge.length, 1)
assert.equal(r.body.project.knowledge[0].name, 'spec.txt')
assert.equal(r.body.project.knowledge[0].size, bytes.byteLength)

// 5b. folder upload (relative path) + traversal rejected
r = await call('/api/deep-projects/knowledge-upload',
  '/api/deep-projects/knowledge-upload?slug=' + slug + '&name=' + encodeURIComponent('lectures/w1/a.md'),
  { method: 'POST', body: bytes })
assert.equal(r.body.ok, true)
r = await call('/api/deep-projects/knowledge-upload',
  '/api/deep-projects/knowledge-upload?slug=' + slug + '&name=' + encodeURIComponent('../evil.md'),
  { method: 'POST', body: bytes })
assert.equal(r.body.ok, false)
r = await call('/api/deep-projects/detail', '/api/deep-projects/detail?slug=' + slug)
const dirEnt = r.body.project.knowledge.find(k => k.name === 'lectures')
assert.ok(dirEnt && dirEnt.dir && dirEnt.size === bytes.byteLength)

// 5c. zip upload is unpacked and the archive removed
import { execFileSync } from 'node:child_process'
{
  const zdir = await (await import('node:fs/promises')).mkdtemp(join((await import('node:os')).tmpdir(), 'zsrc-')); await (await import('node:fs/promises')).mkdir(join(zdir, 'pkg'), { recursive: true })
  await (await import('node:fs/promises')).writeFile(join(zdir, 'pkg', 'z.md'), 'zipped')
  execFileSync('python3', ['-m', 'zipfile', '-c', join(zdir, 't.zip'), join(zdir, 'pkg')])
  const zb = await readFile(join(zdir, 't.zip'))
  r = await call('/api/deep-projects/knowledge-upload',
    '/api/deep-projects/knowledge-upload?slug=' + slug + '&name=t.zip', { method: 'POST', body: zb })
  assert.equal(r.body.ok, true)
  r = await call('/api/deep-projects/detail', '/api/deep-projects/detail?slug=' + slug)
  const k = r.body.project.knowledge
  assert.ok(k.some(e => e.name === 't' && e.dir) && !k.some(e => e.name === 't.zip'))
}

// 5d. chunked upload: pieces append, wrong offset -> 409 + real size, last piece finalizes
{
  const base = '/api/deep-projects/knowledge-upload?slug=' + slug + '&name=big.bin&total=10'
  const piece = (off, str) => call('/api/deep-projects/knowledge-upload', base + '&offset=' + off,
    { method: 'POST', body: new TextEncoder().encode(str) })
  r = await piece(0, '01234'); assert.equal(r.body.ok, true); assert.equal(r.body.done, false)
  r = await piece(9, 'zzz'); assert.equal(r.status, 409); assert.equal(r.body.size, 5)
  r = await piece(5, '56789'); assert.equal(r.body.done, true)
  assert.equal(await readFile(join(root, slug, 'knowledge', 'big.bin'), 'utf8'), '0123456789')
}

// 5e. piece upload: out of order, status/resume, incomplete finish refused, stale version resets
{
  const enc = (x) => new TextEncoder().encode(x)
  const u = (extra) => '/api/deep-projects/knowledge-upload?slug=' + slug + '&name=p.bin&total=10&chunk=4' + extra
  const post = (extra, body) => call('/api/deep-projects/knowledge-upload', u(extra), { method: 'POST', body })
  r = await post('&v=1&idx=2', enc('89')); assert.equal(r.body.ok, true)           // last piece first
  r = await post('&v=1&idx=0', enc('0123')); assert.equal(r.body.ok, true)
  r = await post('&v=1&status=1'); assert.deepEqual(r.body.got.sort(), [0, 2])
  r = await post('&v=1&finish=1'); assert.equal(r.status, 409)                      // piece 1 missing
  r = await post('&v=1&idx=1', enc('45')); assert.equal(r.status, 408)             // short piece: retriable
  r = await post('&v=1&idx=1&finish=1', enc('4567')); assert.equal(r.body.done, true)
  assert.equal(await readFile(join(root, slug, 'knowledge', 'p.bin'), 'utf8'), '0123456789')
  r = await post('&v=1&finish=1'); assert.equal(r.body.ok, true)                    // retry after lost response
  r = await post('&v=2&status=1'); assert.deepEqual(r.body.got, [])                 // other file version: fresh
}

// 5f. active uploads list (dock reads it)
r = await call('/api/deep-projects/uploads', '/api/deep-projects/uploads')
assert.equal(r.body.ok, true); assert.ok(Array.isArray(r.body.uploads))

// 6. star
r = await call('/api/deep-projects/star', '/api/deep-projects/star?slug=' + slug,
  { method: 'POST', body: JSON.stringify({ starred: true }) })
assert.equal(r.body.project.starred, true)

// 7. rename
r = await call('/api/deep-projects/rename', '/api/deep-projects/rename?slug=' + slug,
  { method: 'POST', body: JSON.stringify({ name: 'Renamed' }) })
assert.equal(r.body.project.name, 'Renamed')

// 8. knowledge delete
r = await call('/api/deep-projects/knowledge-delete',
  '/api/deep-projects/knowledge-delete?slug=' + slug + '&name=spec.txt', { method: 'POST' })
assert.equal(r.body.ok, true)

// 8b. memory: legacy notes.md migrates into auto-loaded AGENTS.local.md; add + replace keep the header
await writeFile(join(root, slug, 'notes.md'), '- old fact\n')
r = await call('/api/deep-projects/notes', '/api/deep-projects/notes?slug=' + slug)
assert.equal(r.body.notes, '- old fact\n')
r = await call('/api/deep-projects/note', '/api/deep-projects/note?slug=' + slug, { method: 'POST', body: JSON.stringify({ text: 'new fact' }) })
assert.match(r.body.notes, /^- old fact\n- new fact _\(\d{4}-\d\d-\d\d\)_\n$/)
r = await call('/api/deep-projects/notes', '/api/deep-projects/notes?slug=' + slug, { method: 'POST', body: JSON.stringify({ text: '- only this\n' }) })
assert.equal(r.body.notes, '- only this\n')
const mem = await readFile(join(root, slug, 'AGENTS.local.md'), 'utf8')
assert(mem.startsWith(mod.MEMORY_HEADER ?? '# Project memory') && mem.endsWith('- only this\n'), mem)
await assert.rejects(readFile(join(root, slug, 'notes.md')))

// 8c. agent tools: projects_update edits settings, projects_read returns memory
const tools = Object.fromEntries(mod.buildTools(root).map((t) => [t.name, t]))
const up = await tools.projects_update.execute({ slug, name: 'Renamed', description: 'new desc', instructions: '# hi\n', pinned: true })
assert.deepEqual(up.changed, ['name', 'description', 'instructions', 'pinned'])
const rd = await tools.projects_read.execute({ slug })
assert.equal(rd.name, 'Renamed'); assert.equal(rd.description, 'new desc'); assert.equal(rd.instructions, '# hi\n')
assert.equal(rd.starred, true); assert.equal(rd.memory, '- only this\n')
assert.equal(await readFile(join(root, slug, 'README.md'), 'utf8'), 'new desc\n')

// 8d. archive hides from nothing server-side but flags + unpins; restore clears
r = await call('/api/deep-projects/archive', '/api/deep-projects/archive?slug=' + slug, { method: 'POST', body: JSON.stringify({ archived: true }) })
assert.equal(r.body.project.archived, true); assert.equal(r.body.project.starred, false)
r = await call('/api/deep-projects/rename', '/api/deep-projects/rename?slug=' + slug, { method: 'POST', body: JSON.stringify({ description: 'edited' }) })
assert.equal(r.body.project.description, 'edited'); assert.equal(r.body.project.name, 'Renamed')
await tools.projects_update.execute({ slug, archived: false })
assert.equal((await tools.projects_read.execute({ slug })).archived, false)

// 8e. goal lives in the auto-loaded memory file, survives memory edits, shows in read
await tools.projects_update.execute({ slug, goal: 'Ship it' })
await tools.projects_add_note.execute({ slug, text: 'after goal' })
const rg = await tools.projects_read.execute({ slug })
assert.equal(rg.goal, 'Ship it'); assert.match(rg.memory, /after goal/); assert.doesNotMatch(rg.memory, /Ship it/)
assert.match(await readFile(join(root, slug, 'AGENTS.local.md'), 'utf8'), /## Project goal[\s\S]*Ship it[\s\S]*after goal/)

// 9. delete project
r = await call('/api/deep-projects/delete', '/api/deep-projects/delete?slug=' + slug, { method: 'POST' })
assert.equal(r.body.ok, true)
r = await call('/api/deep-projects/list', '/api/deep-projects/list')
assert.equal(r.body.projects.length, 0)

// 10. slug guard: traversal slugs are rejected by routes AND by the agent
//     tools (which take slugs from model output and reach rm()/writeFile())
r = await call('/api/deep-projects/detail', '/api/deep-projects/detail?slug=..%2Fevil')
assert.equal(r.status, 400); assert.equal(r.body.code, 'badSlug')
await assert.rejects(tools.projects_delete.execute({ slug: '../evil', confirm: true }), /invalid slug/)
await assert.rejects(tools.projects_set_memory.execute({ slug: '..\\evil', text: 'x' }), /invalid slug/)
await assert.rejects(tools.projects_read.execute({ slug: 'a/b' }), /invalid slug/)
// a 61-char slug is too long; 60 is fine (and must not have been created)
await assert.rejects(tools.projects_delete.execute({ slug: 'a'.repeat(61), confirm: true }), /invalid slug/)
r = await call('/api/deep-projects/list', '/api/deep-projects/list')
assert.equal(r.body.projects.length, 0)

// 11. assignments route exists and answers (records are written by the move
//     route, which needs a live dsh agent — covered at core level in test-core)
r = await call('/api/deep-projects/assignments', '/api/deep-projects/assignments')
assert.equal(r.status, 200); assert.equal(r.body.ok, true)
assert.ok(Array.isArray(r.body.assignments))

// 11b. assignments-prune (W10): records for dead chats are dropped, live ones kept
r = await call('/api/deep-projects/assignments-prune', '/api/deep-projects/assignments-prune',
  { method: 'POST', body: JSON.stringify({ live: [] }) })
assert.equal(r.status, 200); assert.equal(r.body.ok, true)
r = await call('/api/deep-projects/assignments-prune', '/api/deep-projects/assignments-prune',
  { method: 'POST', body: JSON.stringify({ live: 'nope' }) })
assert.equal(r.status, 400); assert.equal(r.body.code, 'badBody')

await rm(root, { recursive: true, force: true })
console.log('ALL ROUTE TESTS PASSED')
