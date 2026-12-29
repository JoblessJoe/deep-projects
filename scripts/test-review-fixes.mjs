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

console.log(process.exitCode ? 'REVIEW-FIX TESTS: FAILURES' : `ALL ${n} REVIEW-FIX TESTS PASSED`)
