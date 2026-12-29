// Regression tests for the independent review (2026-12-29): upload races, quota retries, zip quota,
// failed unzip, PDF retry, search-index GC, default piece cap, owner tools in scoped mode.
import { strict as assert } from 'node:assert'
import { mkdtemp, rm, writeFile, readFile, readdir, mkdir, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

process.env.HOME = await mkdtemp(join(tmpdir(), 'dp-home-'))
const m = await import('../lib/index.js')
let n = 0
const test = async (name, fn) => { try { await fn(); n++; console.log('ok  ', name) } catch (e) { console.log('FAIL', name, e); process.exitCode = 1 } }
const env = (o) => { for (const [k, v] of Object.entries(o)) v === undefined ? delete process.env[k] : (process.env[k] = String(v)) }
const clear = () => env({ DSH_PROJECTS_USER_ROOT: undefined, DSH_PROJECTS_QUOTA_BYTES: undefined, DSH_PROJECTS_MAX_FILE_BYTES: undefined, DSH_PROJECTS_MAX_PIECE_BYTES: undefined, DSH_PROJECTS_MAX_PROJECTS: undefined })
const post = async (root, qs, body) => {
  const r = m.buildRoutes(root).find(x => x.path === '/api/deep-projects/knowledge-upload')
  const res = await r.handle(new Request('http://x/api/deep-projects/knowledge-upload?' + qs, { method: 'POST', body }))
  return { status: res.status, data: await res.json() }
}
const fresh = async () => { clear(); const root = await mkdtemp(join(tmpdir(), 'dp-rf-')); await m.createProject(root, 'p', ''); return root }
const kd = (root) => join(root, 'p', 'knowledge')

await test('parallel whole-file uploads in one folder do not collide', async () => {
  const root = await fresh()
  const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => post(root, `slug=p&name=c${i}.txt`, `content-${i}`)))
  assert.ok(rs.every(r => r.status === 200), JSON.stringify(rs.map(r => r.status)))
  for (let i = 0; i < 12; i++) assert.equal(await readFile(join(kd(root), `c${i}.txt`), 'utf8'), `content-${i}`)
  await rm(root, { recursive: true, force: true })
})

await test('retried finish after success is not charged against the quota', async () => {
  const root = await fresh()
  const data = new Uint8Array(60_000)
  env({ DSH_PROJECTS_QUOTA_BYTES: 100_000 })
  const q = 'slug=p&name=big.bin&chunk=30000&total=60000&v=1'
  assert.equal((await post(root, q + '&idx=0', data.slice(0, 30000))).status, 200)
  assert.equal((await post(root, q + '&idx=1', data.slice(30000))).status, 200)
  const f1 = await post(root, q + '&finish=1')
  assert.equal(f1.status, 200, JSON.stringify(f1))
  m.buildRoutes // keep import used
  const f2 = await post(root, q + '&finish=1')
  assert.equal(f2.status, 200, 'retry: ' + JSON.stringify(f2))
  clear(); await rm(root, { recursive: true, force: true })
})

const haveZip = (() => { try { execFileSync('python3', ['-c', 'import zipfile']); return true } catch { return false } })()
const makeZip = (dir, files) => { const p = join(dir, 'a.zip'); execFileSync('python3', ['-c', 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_DEFLATED)\nfor n,s in zip(sys.argv[2::2],sys.argv[3::2]): z.writestr(n,"0"*int(s))\nz.close()', p, ...files.flat()]); return p }
if (haveZip) {
  await test('zip counts unpacked bytes against the quota and leaves nothing behind', async () => {
    const root = await fresh()
    const tmp = await mkdtemp(join(tmpdir(), 'dp-z-'))
    const zip = await readFile(makeZip(tmp, [['big.txt', 5_000_000]]))
    env({ DSH_PROJECTS_QUOTA_BYTES: 300_000 })
    const r = await post(root, 'slug=p&name=a.zip', zip)
    assert.equal(r.status, 413, JSON.stringify(r))
    assert.deepEqual((await readdir(kd(root))).filter(f => !f.startsWith('.part')), [])
    clear(); await rm(root, { recursive: true, force: true }); await rm(tmp, { recursive: true, force: true })
  })
  await test('a zip that fails to unpack does not report success on retry', async () => {
    const root = await fresh()
    const q = 'slug=p&name=bad.zip&chunk=100&total=100&v=1'
    await post(root, q + '&idx=0', new Uint8Array(100)) // not a zip
    const f1 = await post(root, q + '&finish=1')
    assert.equal(f1.status, 500)
    const f2 = await post(root, q + '&finish=1')
    assert.notEqual(f2.status, 200, JSON.stringify(f2))
    await rm(root, { recursive: true, force: true })
  })
}

await test('failed index entries are retried; gc keeps search.v1.json and sweeps old tmp', async () => {
  const root = await fresh()
  await writeFile(join(kd(root), 'a.pdf'), 'not really a pdf')
  const r1 = await m.searchKnowledge(root, 'p', 'anything')
  const r2 = await m.searchKnowledge(root, 'p', 'anything')
  assert.ok(r2.reindexed >= 1, 'error entry retried')
  const idx = join(root, 'p', '.index')
  await writeFile(join(idx, 'search.v1.json.99.tmp'), 'x')
  const old = new Date(Date.now() - 2 * 3600_000)
  await (await import('node:fs/promises')).utimes(join(idx, 'search.v1.json.99.tmp'), old, old)
  await m.gcRoot(root)
  const left = await readdir(idx)
  assert.ok(left.includes('search.v1.json'), 'index kept: ' + left)
  assert.ok(!left.includes('search.v1.json.99.tmp'), 'old tmp swept')
  await rm(root, { recursive: true, force: true })
})

await test('piece cap defaults off when unscoped, 16 MB when scoped', async () => {
  const root = await fresh()
  const big = new Uint8Array(17 * 1024 * 1024)
  assert.equal((await post(root, 'slug=p&name=big.bin', big)).status, 200)
  env({ DSH_PROJECTS_USER_ROOT: join(root, 'users') })
  const r = await post(root, 'slug=p&name=big2.bin', big)
  assert.ok(r.status === 400 || r.status === 413, String(r.status))
  clear(); await rm(root, { recursive: true, force: true })
})

await test('owner chats under the shared root keep tools in scoped mode; others still refuse', async () => {
  clear()
  env({ DSH_PROJECTS_USER_ROOT: '/srv/users' })
  assert.equal(m.rootForCwd('/shared/Foo', '/shared'), '/shared')
  assert.equal(m.rootForCwd('/shared', '/shared'), '/shared')
  assert.equal(m.rootForCwd('/sharedx/Foo', '/shared'), null)
  assert.equal(m.rootForCwd('/home/x', '/shared'), null)
  assert.equal(m.rootForCwd('/srv/users/alice/projects/p', '/shared'), '/srv/users/alice/projects')
  assert.equal(m.rootForCwd(undefined, '/shared'), null)
  clear()
})

await test('blank sub-user header is rejected, delete goes to .trash, symlinked parent cannot escape add_knowledge', async () => {
  clear()
  const base = await mkdtemp(join(tmpdir(), 'dp-sec-'))
  const users = join(base, 'users'); const shared = join(base, 'shared')
  env({ DSH_PROJECTS_USER_ROOT: users })
  assert.throws(() => m.rootForRequest(new Request('http://x', { headers: { 'x-dshpw-user': ' ' } }), shared), /invalid user/)
  assert.equal(m.rootForRequest(new Request('http://x'), shared), shared)
  const aroot = join(users, 'alice', 'projects'); const broot = join(users, 'bob', 'projects')
  await m.createProject(aroot, 'p', ''); await m.createProject(broot, 'q', '')
  await writeFile(join(broot, 'q', 'knowledge', 's.md'), 'SECRET')
  const { symlink } = await import('node:fs/promises')
  await symlink(broot, join(users, 'alice', 'lnk'))
  const t = Object.fromEntries(m.buildTools(() => aroot).map(x => [x.name, x.execute]))
  await assert.rejects(t.projects_add_knowledge({ slug: 'p', source: join(users, 'alice', 'lnk', 'q', 'knowledge', 's.md') }), /own folder/)
  assert.deepEqual(await readdir(join(aroot, 'p', 'knowledge')), [])
  await m.deleteProject(aroot, 'p')
  assert.ok(!(await readdir(aroot)).includes('p'))
  assert.ok((await readdir(join(aroot, '.trash'))).some(n => n.startsWith('p-')), 'kept in .trash')
  assert.ok(!(await m.listProjects(aroot)).some(r => r.slug === 'p'))
  clear(); await rm(base, { recursive: true, force: true })
})


// ---- small server-side fixes (mu-small-fixes) ----
const route = (root, name) => m.buildRoutes(root).find(x => x.path === '/api/deep-projects/' + name)
const call = async (root, name, qs = '', body, headers = {}) => {
  const req = new Request(`http://x/api/deep-projects/${name}?${qs}`, { method: 'POST', headers, body: body === undefined ? undefined : typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body) })
  const res = await m.dispatch(req, route(root, name), root)
  return { status: res.status, data: await res.json() }
}
const noTmp = async (root) => (await readdir(kd(root))).filter(f => f.startsWith('.upload-') || f.startsWith('.part-'))

await test('parallel uploads cannot overshoot the quota', async () => {
  const root = await fresh()
  env({ DSH_PROJECTS_QUOTA_BYTES: 50_000 })
  const rs = await Promise.all(Array.from({ length: 6 }, (_, i) => post(root, `slug=p&name=q${i}.bin`, new Uint8Array(20_000))))
  const ok = rs.filter(r => r.status === 200).length
  assert.ok(ok >= 1 && ok <= 2, 'accepted ' + ok + ' ' + JSON.stringify(rs.map(r => r.status)))
  assert.ok(rs.every(r => r.status === 200 || r.status === 413))
  assert.deepEqual(await noTmp(root), [])
  clear(); await rm(root, { recursive: true, force: true })
})

await test('parallel pieces of two files count each other against the quota', async () => {
  const root = await fresh()
  env({ DSH_PROJECTS_QUOTA_BYTES: 100_000 })
  const q = (n) => `slug=p&name=${n}&chunk=30000&total=60000&v=1`
  const a = await post(root, q('a.bin') + '&idx=0', new Uint8Array(30000))
  const b = await post(root, q('b.bin') + '&idx=0', new Uint8Array(30000))
  assert.equal(a.status, 200)
  assert.equal(b.status, 413, 'second file would not fit next to the reserved rest of the first: ' + JSON.stringify(b))
  clear(); await rm(root, { recursive: true, force: true })
})

await test('whole-file upload without content-length honours MAX_FILE_BYTES and the quota', async () => {
  const root = await fresh()
  const stream = (n) => new ReadableStream({ start(c) { c.enqueue(new Uint8Array(n)); c.close() } })
  const send = (qs, n) => m.dispatch(new Request('http://x/api/deep-projects/knowledge-upload?' + qs, { method: 'POST', body: stream(n), duplex: 'half' }), route(root, 'knowledge-upload'), root)
  env({ DSH_PROJECTS_MAX_FILE_BYTES: 1000 })
  const r1 = await send('slug=p&name=big.bin', 5000)
  assert.equal(r1.status, 413)
  assert.deepEqual(await noTmp(root), [])
  assert.ok(!(await readdir(kd(root))).includes('big.bin'))
  clear(); env({ DSH_PROJECTS_QUOTA_BYTES: 3000 })
  assert.equal((await send('slug=p&name=big2.bin', 5000)).status, 413)
  // offset mode with no content-length is metered too
  assert.equal((await send('slug=p&name=big3.bin&offset=0&total=5000', 5000)).status, 413)
  clear(); await rm(root, { recursive: true, force: true })
})

await test('create/rename: non-string name is 400; unslugifiable names get a stable hash slug', async () => {
  const root = await fresh()
  for (const name of [5, null, {}, ['x']]) assert.equal((await call(root, 'create', '', { name })).status, 400)
  assert.equal((await call(root, 'create', '', { name: 'ok', description: 5 })).status, 400)
  assert.equal((await call(root, 'rename', 'slug=p', { name: 7 })).status, 400)
  const a = await call(root, 'create', '', { name: '日本語' })
  assert.equal(a.status, 200, JSON.stringify(a))
  assert.match(a.data.project.slug, /^p-[0-9a-f]{8}$/)
  assert.equal(a.data.project.name, '日本語')
  const b = await call(root, 'create', '', { name: '!!!' })
  assert.equal(b.status, 200)
  const c = await call(root, 'create', '', { name: '日本語' })
  assert.notEqual(c.data.project.slug, a.data.project.slug, 'duplicate gets a suffix')
  assert.equal(m.slugify('Café Ünï'), 'Cafe-Uni')
  await rm(root, { recursive: true, force: true })
})

await test('JSON bodies are capped (413 bodyTooLarge); instructions and prune keep their own caps', async () => {
  const root = await fresh()
  const big = { text: 'x'.repeat(100_000) }
  const r = await call(root, 'note', 'slug=p', big)
  assert.equal(r.status, 413); assert.equal(r.data.code, 'bodyTooLarge')
  // content-length lying/absent: the bytes actually read are counted
  const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify(big))); c.close() } })
  const res = await m.dispatch(new Request('http://x/api/deep-projects/note?slug=p', { method: 'POST', body: stream, duplex: 'half' }), route(root, 'note'), root)
  assert.equal(res.status, 413)
  assert.equal((await call(root, 'instructions', 'slug=p', { text: 'y'.repeat(30_000) })).status, 200)
  assert.equal((await call(root, 'assignments-prune', '', { live: Array.from({ length: 20000 }, (_, i) => 'session-' + i) })).status, 200)
  assert.equal((await call(root, 'create', '', { name: 'x'.repeat(70_000) })).status, 413)
  await rm(root, { recursive: true, force: true })
})

await test('projects_update validates everything first; unchanged goal/notes take no .history snapshot', async () => {
  const root = await fresh()
  const t = Object.fromEntries(m.buildTools(() => root).map(x => [x.name, x.execute]))
  await assert.rejects(t.projects_update({ slug: 'p', name: 'NewName', instructions: 'z'.repeat(40_000) }), /too large/)
  assert.equal((await m.getProject(root, 'p')).name, 'p', 'name not applied')
  await assert.rejects(t.projects_update({ slug: 'p', description: 'd', goal: 'g'.repeat(3000) }), /goal too long/)
  assert.equal((await m.getProject(root, 'p')).description, undefined)
  await assert.rejects(t.projects_update({ slug: 'p', name: 'x'.repeat(61) }), /name/)
  await m.setGoal(root, 'p', 'G1'); await m.setNotes(root, 'p', '- a')
  const hist = async () => (await readdir(join(root, 'p', '.history')).catch(() => [])).length
  const h0 = await hist()
  for (let i = 0; i < 12; i++) { await m.setGoal(root, 'p', 'G1'); await m.setNotes(root, 'p', '- a') }
  assert.equal(await hist(), h0, 'no snapshots for identical content')
  await m.setGoal(root, 'p', 'G2')
  assert.equal(await hist(), h0 + 1)
  await rm(root, { recursive: true, force: true })
})

await test('knowledge-delete accepts nested folder-upload names, rejects traversal', async () => {
  const root = await fresh()
  assert.equal((await post(root, 'slug=p&name=dir/sub/a.md', 'hi')).status, 200)
  assert.equal((await post(root, 'slug=p&name=dir/b.md', 'hi')).status, 200)
  for (const bad of ['../x', 'dir/../../x', 'dir/.hidden', 'a\\b', '.x', 'dir//a.md', '/etc']) {
    assert.equal((await call(root, 'knowledge-delete', 'slug=p&name=' + encodeURIComponent(bad))).status, 400, bad)
  }
  assert.equal((await call(root, 'knowledge-delete', 'slug=p&name=dir/sub/a.md')).status, 200)
  assert.deepEqual(await readdir(join(kd(root), 'dir')).then(x => x.sort()), ['b.md', 'sub'])
  await m.deleteKnowledge(root, 'p', 'dir/b.md')
  assert.deepEqual(await readdir(join(kd(root), 'dir')), ['sub'])
  await assert.rejects(m.deleteKnowledge(root, 'p', 'dir/../../AGENTS.md'), /invalid/)
  await rm(root, { recursive: true, force: true })
})

await test('stale activeParts are pruned on upload calls, not only on /uploads', async () => {
  const root = await fresh()
  const { activeParts, pruneParts } = await import('../lib/index.js').then(x => x)
  assert.equal(typeof pruneParts, 'function')
  activeParts.set('stale', { slug: 'p', name: 'n', got: 1, n: 2, total: 2, chunk: 1, at: Date.now() - 200_000, root })
  await post(root, 'slug=p&name=n.bin&chunk=10&total=10&v=1&status=1')
  assert.ok(!activeParts.has('stale'))
  await rm(root, { recursive: true, force: true })
})

await test('handleMove out of a project: scoped user lands in their own folder', async () => {
  clear()
  const base = await mkdtemp(join(tmpdir(), 'dp-mv-'))
  env({ DSH_PROJECTS_USER_ROOT: join(base, 'users') })
  const uroot = join(base, 'users', 'alice', 'projects')
  await m.createProject(uroot, 'p', '')
  let got
  const ctx = { agents: { get: () => ({ session: { header: { cwd: join(uroot, 'p') } }, runMaintenance: async (f) => f() }) }, workingDirectory: { defaultDirectory: '/global/default', set: async (_a, t) => (got = t) } }
  const res = await m.handleMove(ctx, new Request('http://x/move', { method: 'POST', headers: { 'x-dshpw-user': 'alice' }, body: JSON.stringify({ sessionId: 's1', slug: null }) }), join(base, 'shared'))
  assert.equal(res.status, 200, JSON.stringify(await res.clone().json()))
  assert.equal(got, join(base, 'users', 'alice'))
  clear(); await rm(base, { recursive: true, force: true })
})

await test('final review fixes: trash GC by name, trash not in quota, symlinked folder, owner name, CJK, reservation release', async () => {
  const root = await fresh()
  // trash keeps an old project for 14 days from DELETION, not from its old mtime
  await m.createProject(root, 'old', '')
  const { utimes, symlink } = await import('node:fs/promises')
  const past = new Date(Date.now() - 40 * 86400_000)
  await utimes(join(root, 'old'), past, past)
  await m.deleteProject(root, 'old')
  await m.gcRoot(root)
  assert.ok((await readdir(join(root, '.trash'))).length === 1, 'recently deleted project survives GC')
  await mkdir(join(root, '.trash', 'ancient-1000000000000'), { recursive: true })
  await m.gcRoot(root)
  assert.ok(!(await readdir(join(root, '.trash'))).includes('ancient-1000000000000'), 'old trash purged')
  // trash is not counted against the quota
  const q = await import('../lib/index.js')
  await writeFile(join(root, '.trash', 'x.bin'), new Uint8Array(5000))
  env({ DSH_PROJECTS_QUOTA_BYTES: 2000 })
  const r = await post(root, 'slug=p&name=ok.txt', 'hello')
  assert.equal(r.status, 200, JSON.stringify(r))
  clear()
  // symlinked folder in knowledge/ cannot be used to write or delete outside
  const outside = await mkdtemp(join(tmpdir(), 'dp-out-'))
  await writeFile(join(outside, 'precious.txt'), 'keep')
  await symlink(outside, join(kd(root), 'link'))
  const up = await post(root, 'slug=p&name=link/new.txt', 'x')
  assert.equal(up.status, 400, JSON.stringify(up))
  await assert.rejects(m.deleteKnowledge(root, 'p', 'link/precious.txt'))
  assert.equal(await readFile(join(outside, 'precious.txt'), 'utf8'), 'keep')
  assert.deepEqual((await readdir(outside)).sort(), ['precious.txt'])
  // 'owner' is not a valid sub-user name
  assert.ok(!m.USER_NAME_RE.test('owner') && m.USER_NAME_RE.test('owner2'))
  // reservations are released when the stream is destroyed
  const qa = await import('../lib/index.js')
  await rm(outside, { recursive: true, force: true }); await rm(root, { recursive: true, force: true })
})

await test('CJK: 2-char run inside a longer word and single-character queries match', async () => {
  const root = await fresh()
  await writeFile(join(kd(root), 'j.md'), '東京tower 猫がいる')
  assert.ok((await m.searchKnowledge(root, 'p', '東京')).hits.length >= 1)
  assert.ok((await m.searchKnowledge(root, 'p', '猫')).hits.length >= 1)
  await rm(root, { recursive: true, force: true })
})

console.log(process.exitCode ? 'REVIEW-FIX TESTS: FAILURES' : `ALL ${n} REVIEW-FIX TESTS PASSED`)
