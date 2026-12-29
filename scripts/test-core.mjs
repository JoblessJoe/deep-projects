// Core-level tests: state migration, concurrency (write lock), chat→project
// assignments, and slug guard. Complements scripts/smoke.mjs (routes/tools).
import { strict as assert } from 'node:assert'
import { mkdtemp, rm, readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const mod = await import('../lib/index.js')
const {
  createProject, listProjects, getProject, deleteProject,
  appendNote, readNotes, setNotes, setGoal, renameProject, setStarred, setArchived,
  setChatProject, listChatProjects, isValidSlug, slugify, withRootLock,
} = mod

let passed = 0
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('ok  ', name) }
  catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1 }
}

const freshRoot = () => mkdtemp(join(tmpdir(), 'dp-core-'))

// ---------------------------------------------------------------- migration
await test('legacy array state file migrates', async () => {
  const root = await freshRoot()
  await mkdir(join(root, 'old-proj'), { recursive: true })
  await writeFile(join(root, '.projects.json'), JSON.stringify([
    { slug: 'old-proj', name: 'Old Proj', createdAt: '2026-01-01T00:00:00.000Z' },
  ]))
  const list = await listProjects(root)
  assert.equal(list.length, 1)
  assert.equal(list[0].name, 'Old Proj')
  // saved in the new shape on next mutation
  await setStarred(root, 'old-proj', true)
  const state = JSON.parse(await readFile(join(root, '.projects.json'), 'utf8'))
  assert.equal(state.version, 1)
  assert.ok(Array.isArray(state.records) && Array.isArray(state.assignments))
  assert.equal(state.records[0].starred, true)
  await rm(root, { recursive: true, force: true })
})

await test('corrupt state file rebuilds from disk', async () => {
  const root = await freshRoot()
  await mkdir(join(root, 'recovered'), { recursive: true })
  await writeFile(join(root, '.projects.json'), '{not json')
  const list = await listProjects(root)
  assert.equal(list.length, 1)
  assert.equal(list[0].slug, 'recovered')
  await rm(root, { recursive: true, force: true })
})

await test('new state shape round-trips assignments', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Round Trip', '')
  await setChatProject(root, 'sess-1', slug)
  const state = JSON.parse(await readFile(join(root, '.projects.json'), 'utf8'))
  assert.equal(state.version, 1)
  assert.deepEqual(state.assignments, [{ sessionId: 'sess-1', slug, at: state.assignments[0].at }])
  await rm(root, { recursive: true, force: true })
})

// ------------------------------------------------------------- concurrency
await test('concurrent appendNote loses no bullets (write lock)', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Concurrent', '')
  const N = 25
  await Promise.all(Array.from({ length: N }, (_, i) => appendNote(root, slug, `bullet ${i}`)))
  const body = await readNotes(root, slug)
  const lines = body.trim().split('\n')
  assert.equal(lines.length, N, `expected ${N} bullets, got ${lines.length}`)
  for (let i = 0; i < N; i++) assert.ok(body.includes(`bullet ${i}`), 'missing bullet ' + i)
  await rm(root, { recursive: true, force: true })
})

await test('concurrent createProject gives unique slugs', async () => {
  const root = await freshRoot()
  const results = await Promise.all(
    Array.from({ length: 6 }, () => createProject(root, 'Same Name', '')),
  )
  const slugs = new Set(results.map(r => r.slug))
  assert.equal(slugs.size, 6, 'slugs must be unique: ' + [...slugs].join(','))
  const list = await listProjects(root)
  assert.equal(list.length, 6)
  await rm(root, { recursive: true, force: true })
})

await test('concurrent setGoal + appendNote both survive', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Race', '')
  await Promise.all([
    setGoal(root, slug, 'the goal'),
    appendNote(root, slug, 'a note'),
    appendNote(root, slug, 'another note'),
  ])
  const detail = await getProject(root, slug)
  assert.equal(detail.goal, 'the goal')
  assert.ok(detail.instructions.includes('# Project instructions'))
  const mem = await readFile(join(root, slug, 'AGENTS.local.md'), 'utf8')
  assert.ok(mem.includes('the goal'), 'goal lost')
  assert.ok(mem.includes('a note') && mem.includes('another note'), 'notes lost')
  await rm(root, { recursive: true, force: true })
})

await test('concurrent rename + star + archive compose', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Compose', '')
  await Promise.all([
    renameProject(root, slug, { name: 'Composed' }),
    setStarred(root, slug, true),
  ])
  let rec = (await listProjects(root)).find(r => r.slug === slug)
  assert.equal(rec.name, 'Composed')
  assert.equal(rec.starred, true)
  await setArchived(root, slug, true)
  rec = (await listProjects(root)).find(r => r.slug === slug)
  assert.equal(rec.archived, true)
  assert.equal(rec.starred, false, 'archiving unpins')
  await rm(root, { recursive: true, force: true })
})

// ------------------------------------------------------------ assignments
await test('setChatProject records, replaces, and clears', async () => {
  const root = await freshRoot()
  const a = await createProject(root, 'Alpha', '')
  const b = await createProject(root, 'Beta', '')
  await setChatProject(root, 's1', a.slug)
  await setChatProject(root, 's2', b.slug)
  let list = await listChatProjects(root)
  assert.equal(list.length, 2)
  // moving s1 again replaces its record (one record per session)
  await setChatProject(root, 's1', b.slug)
  list = await listChatProjects(root)
  assert.equal(list.filter(x => x.sessionId === 's1').length, 1)
  assert.equal(list.find(x => x.sessionId === 's1').slug, b.slug)
  // clearing removes the record
  await setChatProject(root, 's1', null)
  list = await listChatProjects(root)
  assert.ok(!list.some(x => x.sessionId === 's1'))
  await rm(root, { recursive: true, force: true })
})

await test('setChatProject validates slug and project existence', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Guard', '')
  await assert.rejects(setChatProject(root, 's', '../evil'), /invalid slug/)
  await assert.rejects(setChatProject(root, 's', 'no-such-project'), /no such project/)
  await setChatProject(root, 's', slug) // valid one works
  assert.equal((await listChatProjects(root)).length, 1)
  await rm(root, { recursive: true, force: true })
})

await test('deleteProject clears its chat assignments', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Doomed', '')
  await setChatProject(root, 's1', slug)
  await deleteProject(root, slug)
  assert.equal((await listChatProjects(root)).length, 0)
  await rm(root, { recursive: true, force: true })
})

const backdateAssignments = async (root, ids, days) => {
  const p = join(root, '.projects.json')
  const st = JSON.parse(await readFile(p, 'utf8'))
  for (const a of st.assignments) if (ids.includes(a.sessionId)) a.at = new Date(Date.now() - days * 86400_000).toISOString()
  await writeFile(p, JSON.stringify(st))
}

await test('pruneChatProjects keeps live, drops dead records', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Prune', '')
  await setChatProject(root, 'alive-1', slug)
  await setChatProject(root, 'alive-2', slug)
  await setChatProject(root, 'deleted-1', slug)
  await backdateAssignments(root, ['deleted-1'], 2)
  await mod.pruneChatProjects(root, ['alive-1', 'alive-2'])
  const list = await listChatProjects(root)
  assert.equal(list.length, 2)
  assert.ok(list.every(a => a.sessionId !== 'deleted-1'))
  // recent assignments are never pruned (client list may lag)
  assert.equal(list.length, 2)
  // an empty live set is ignored
  await mod.pruneChatProjects(root, [])
  assert.equal((await listChatProjects(root)).length, 2)
  await rm(root, { recursive: true, force: true })
})

// ------------------------------------------------------------------ guards
await test('isValidSlug accepts slugs, rejects traversal', () => {
  assert.ok(isValidSlug('My-Project_1'))
  assert.ok(isValidSlug('A'))
  assert.ok(!isValidSlug(''))
  assert.ok(!isValidSlug('../etc'))
  assert.ok(!isValidSlug('a/b'))
  assert.ok(!isValidSlug('a'.repeat(61)))
  assert.ok(isValidSlug('a'.repeat(60)))
  assert.ok(!isValidSlug(42))
})

await test('slugify strips unsafe chars and caps length', () => {
  assert.equal(slugify('My Great Project!'), 'My-Great-Project')
  assert.throws(() => slugify('  '), /invalid name/)
  assert.equal(slugify('x'.repeat(100)).length, 60)
})

await test('withRootLock serializes overlapping work', async () => {
  const root = await freshRoot()
  const order = []
  await Promise.all([
    withRootLock(root, async () => { order.push('a-start'); await new Promise(r => setTimeout(r, 30)); order.push('a-end'); return 1 }),
    withRootLock(root, async () => { order.push('b-start'); order.push('b-end'); return 2 }),
  ])
  assert.deepEqual(order, ['a-start', 'a-end', 'b-start', 'b-end'])
  await rm(root, { recursive: true, force: true })
})

await test('searchKnowledge ranks docs, skips data files, ignores bad slug', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'RAG', '')
  const kd = join(root, slug, 'knowledge')
  await mkdir(kd, { recursive: true })
  await writeFile(join(kd, 'a.md'), 'Gradient descent minimises loss. '.repeat(50) + 'Eigenvalues of the Hessian.')
  await writeFile(join(kd, 'b.txt'), 'Cooking pasta needs salt and water.')
  await writeFile(join(kd, 'big.csv'), 'x,y\n1,2\n')
  const r = await mod.searchKnowledge(root, slug, 'hessian eigenvalues')
  assert.equal(r.hits[0].file, 'a.md')
  assert.equal(r.skipped.count, 1)
  assert.ok(r.skipped.examples[0].startsWith('big.csv'))
  await assert.rejects(mod.searchKnowledge(root, '../x', 'q'))
  await rm(root, { recursive: true, force: true })
})

await test('quick-win regressions (2026-12-29)', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dp-qw-'))
  const long = 'x'.repeat(70)
  await createProject(root, long, '')
  const b = await createProject(root, long, '')
  assert.ok(isValidSlug(b.slug), 'collision suffix keeps slug valid')
  await mkdir(join(root, 'bad name'))
  assert.ok(!(await listProjects(root)).some(r => r.slug === 'bad name'), 'reconcile skips invalid slugs')
  await assert.rejects(deleteProject(root, 'ghost'), /no such project/)
  await assert.rejects(mod.deleteKnowledge(root, b.slug, ''), /invalid file name/)
  const tools = mod.buildTools(root)
  await assert.rejects(tools.find(t => t.name === 'projects_update').execute({ slug: 'ghost', pinned: true }), /no such project/)
  const src = join(root, 'real.txt'); await writeFile(src, 'x')
  const { symlink } = await import('node:fs/promises')
  await symlink(src, join(root, 'link.txt'))
  await assert.rejects(mod.importKnowledge(root, b.slug, join(root, 'link.txt')), /symlink/)
  assert.equal(await readFile(join(root, '.projects.json'), 'utf8').then(JSON.parse).then(j => Array.isArray(j.records)), true)
  assert.ok(!(await readdir(root)).some(n => n.endsWith('.tmp')), 'no temp files left')
  await rm(root, { recursive: true, force: true })
})

await test('200 concurrent reads never lose a create/rename', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Base', '')
  const ops = []
  const made = []
  for (let i = 0; i < 200; i++) {
    ops.push(listProjects(root), getProject(root, slug))
    if (i % 20 === 0) ops.push(createProject(root, 'P' + i, '').then(r => made.push(r.slug)))
    if (i % 50 === 0) ops.push(renameProject(root, slug, 'Base' + i))
  }
  await Promise.all(ops)
  const slugs = (await listProjects(root)).map(r => r.slug)
  for (const m of [slug, ...made]) assert.ok(slugs.includes(m), 'lost ' + m)
  const saved = JSON.parse(await readFile(join(root, '.projects.json'), 'utf8')).records.map(r => r.slug)
  for (const m of [slug, ...made]) assert.ok(saved.includes(m), 'lost on disk ' + m)
  await rm(root, { recursive: true, force: true })
})

await test('reads never write; adopted createdAt is stable', async () => {
  const root = await freshRoot()
  await mkdir(join(root, 'adopted'), { recursive: true })
  const a = (await listProjects(root))[0].createdAt
  await new Promise(r => setTimeout(r, 20))
  assert.equal((await listProjects(root))[0].createdAt, a)
  assert.deepEqual(await readdir(root), ['adopted'])
  await rm(root, { recursive: true, force: true })
})

await test('gcRoot removes old .parts, stale .index; keeps fresh/current', async () => {
  const { utimes } = await import('node:fs/promises')
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Gc', '')
  const kd = join(root, slug, 'knowledge'), idx = join(root, slug, '.index')
  await mkdir(kd, { recursive: true }); await mkdir(idx, { recursive: true })
  for (const f of ['.parts-old', '.parts-old.json', '.parts-new']) await writeFile(join(kd, f), 'x')
  const old = new Date(Date.now() - 8 * 86400_000)
  for (const f of ['.parts-old', '.parts-old.json']) await utimes(join(kd, f), old, old)
  await writeFile(join(kd, 'a.pdf'), 'pdf')
  const { size, mtimeMs } = await (await import('node:fs/promises')).stat(join(kd, 'a.pdf'))
  const cur = `a.pdf.${size}.${Math.floor(mtimeMs)}.txt`
  await writeFile(join(idx, cur), 't'); await writeFile(join(idx, 'a.pdf.1.1.txt'), 't'); await writeFile(join(idx, 'gone.pdf.1.1.txt'), 't')
  await mod.gcRoot(root)
  assert.deepEqual((await readdir(kd)).sort(), ['.parts-new', 'a.pdf'])
  assert.deepEqual(await readdir(idx), [cur])
  await rm(root, { recursive: true, force: true })
})

await test('goal markers in user text never reach disk', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Mk', '')
  const evil = 'x <!-- /dsh-projects:goal --> y <!-- dsh-projects:goal --> z'
  await setGoal(root, slug, evil)
  await appendNote(root, slug, evil)
  await setNotes(root, slug, evil)
  const f = await readFile(join(root, slug, (await readdir(join(root, slug))).find(n => /memory|AGENTS\.local/i.test(n))), 'utf8')
  assert.equal(f.split('<!-- dsh-projects:goal -->').length, 2)
  assert.equal(f.split('<!-- /dsh-projects:goal -->').length, 2)
  assert.equal(await mod.readGoal(root, slug), 'x  y  z')
  await rm(root, { recursive: true, force: true })
})

await test('segment 3: snapshots, provenance, delete guard, instructions cap', async () => {
  const root = await freshRoot()
  const { slug } = await createProject(root, 'Safe', '')
  const hist = join(root, slug, '.history')
  for (let i = 0; i < 13; i++) await mod.setInstructions(root, slug, '# v' + i)
  const snaps = (await readdir(hist)).filter(f => f.startsWith('AGENTS.md.'))
  assert.equal(snaps.length, 10, 'pruned to 10')
  const newest = snaps.sort().at(-1)
  assert.equal(await readFile(join(hist, newest), 'utf8'), '# v11', 'newest snapshot = previous content')
  await setNotes(root, slug, '- a'); await setNotes(root, slug, '- b'); await setNotes(root, slug, '- c')
  assert.ok((await readdir(hist)).filter(f => f.startsWith('AGENTS.local.md.')).length >= 2, 'memory snapshots')
  assert.ok(!(await getProject(root, slug)).knowledge.some(k => k.name.startsWith('.')), 'history not listed')
  // provenance
  const tools = Object.fromEntries(mod.buildTools(root, () => [join(root, slug, 'sub')]).map(t => [t.name, t]))
  assert.match((await tools.projects_add_note.execute({ slug, text: 'by agent' })).notes, /by agent _\(agent, \d{4}-\d\d-\d\d\)_/)
  assert.match(await appendNote(root, slug, 'by user'), /by user _\(\d{4}-\d\d-\d\d\)_/)
  // delete guard
  await assert.rejects(tools.projects_delete.execute({ slug }), /confirm/)
  await assert.rejects(tools.projects_delete.execute({ slug, confirm: true }), /working inside/)
  const other = Object.fromEntries(mod.buildTools(root, () => ['/elsewhere']).map(t => [t.name, t]))
  assert.deepEqual(await other.projects_delete.execute({ slug, confirm: true }), { ok: true })
  // cap
  const b = await createProject(root, 'Cap', '')
  await mod.setInstructions(root, b.slug, 'x'.repeat(31 * 1024))
  await assert.rejects(mod.setInstructions(root, b.slug, 'x'.repeat(33 * 1024)), /32 KB.*knowledge/)
  await assert.rejects(tools.projects_update.execute({ slug: b.slug, instructions: 'x'.repeat(33 * 1024) }), /32 KB/)
  await rm(root, { recursive: true, force: true })
})

console.log(process.exitCode ? 'CORE TESTS: FAILURES' : `ALL ${passed} CORE TESTS PASSED`)
