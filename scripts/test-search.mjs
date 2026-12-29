// Search index + worker tests.
import { strict as assert } from 'node:assert'
import { mkdtemp, rm, writeFile, mkdir, utimes, unlink, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { createProject, searchKnowledge } = await import('../lib/index.js')
let passed = 0
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('ok  ', name) }
  catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1 }
}
const mk = async (root, name = 'P') => {
  const { slug } = await createProject(root, name, '')
  const kd = join(root, slug, 'knowledge')
  await mkdir(kd, { recursive: true })
  return { slug, kd }
}
const fresh = () => mkdtemp(join(tmpdir(), 'dp-search-'))

await test('event loop stays responsive while indexing 50 x 1 MB', async () => {
  const root = await fresh()
  const { slug, kd } = await mk(root)
  const para = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor. '
  for (let i = 0; i < 50; i++) await writeFile(join(kd, `f${i}.txt`), para.repeat(Math.ceil(1e6 / para.length)) + ` needle${i}`)
  let last = Date.now(), maxLag = 0
  const t = setInterval(() => { const n = Date.now(); maxLag = Math.max(maxLag, n - last - 10); last = n }, 10)
  const r = await searchKnowledge(root, slug, 'needle7')
  clearInterval(t)
  assert.equal(r.hits[0].file, 'f7.txt')
  assert.ok(maxLag < 50, `event-loop lag ${maxLag}ms`)
  await rm(root, { recursive: true, force: true })
})

await test('incremental reindex, deletion, overlap straddle', async () => {
  const root = await fresh()
  const { slug, kd } = await mk(root)
  await writeFile(join(kd, 'a.md'), 'alpha bravo. '.repeat(100) + 'zebramarker quokkamarker ' + 'filler word '.repeat(100))
  await writeFile(join(kd, 'b.md'), 'charlie delta')
  assert.equal((await searchKnowledge(root, slug, 'charlie')).reindexed, 2)
  assert.equal((await searchKnowledge(root, slug, 'charlie')).reindexed, 0)
  await writeFile(join(kd, 'b.md'), 'charlie echo')
  await utimes(join(kd, 'b.md'), new Date(), new Date(Date.now() + 5000))
  assert.equal((await searchKnowledge(root, slug, 'echo')).reindexed, 1)
  await unlink(join(kd, 'b.md'))
  assert.equal((await searchKnowledge(root, slug, 'charlie')).hits.length, 0)
  const r = await searchKnowledge(root, slug, 'zebramarker quokkamarker')
  assert.ok(r.hits[0].text.includes('zebramarker') && r.hits[0].text.includes('quokkamarker'))
  await rm(root, { recursive: true, force: true })
})

await test('concurrent queries on two projects; per-user roots isolated', async () => {
  const ra = await fresh(), rb = await fresh()
  const a = await mk(ra), b = await mk(rb)
  await writeFile(join(a.kd, 'x.md'), 'secretalice')
  await writeFile(join(b.kd, 'x.md'), 'secretbob')
  const [x, y] = await Promise.all([searchKnowledge(ra, a.slug, 'secretalice'), searchKnowledge(rb, b.slug, 'secretalice')])
  assert.equal(x.hits.length, 1)
  assert.equal(y.hits.length, 0)
  await rm(ra, { recursive: true, force: true }); await rm(rb, { recursive: true, force: true })
})

await test('CJK: 日本 matches a document containing 日本語', async () => {
  const root = await fresh()
  const { slug, kd } = await mk(root)
  await writeFile(join(kd, 'j.md'), '私は日本語を勉強しています')
  assert.equal((await searchKnowledge(root, slug, '日本')).hits.length, 1)
  assert.equal((await searchKnowledge(root, slug, '日本語')).hits.length, 1)
  await rm(root, { recursive: true, force: true })
})

await test('search index is not saved past the storage quota', async () => {
  const root = await fresh()
  const { slug, kd } = await mk(root)
  await writeFile(join(kd, 'a.md'), 'hello world '.repeat(50))
  process.env.DSH_PROJECTS_QUOTA_BYTES = '1200'
  const r = await searchKnowledge(root, slug, 'hello')
  delete process.env.DSH_PROJECTS_QUOTA_BYTES
  assert.equal(r.hits.length, 1, 'results still come back')
  await assert.rejects(stat(join(root, slug, '.index', 'search.v1.json')), 'index not written')
  await rm(root, { recursive: true, force: true })
})

console.log(process.exitCode ? 'SEARCH TESTS: FAILURES' : `ALL ${passed} SEARCH TESTS PASSED`)
