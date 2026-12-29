// Two-user harness (multi-user segment 0): drives the real route wrapper (dispatch / handleMove)
// and the agent tools as alice, bob and the owner against a temp shared root + user root.
// Run: node scripts/test-multiuser.mjs
import { mkdtemp, mkdir, writeFile, readFile, readdir, symlink, stat, lstat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'


console.error = () => {} // expected 404/500 paths log
const tmp = await mkdtemp(join(tmpdir(), 'dp-mu-'))
process.env.HOME = join(tmp, 'home') // error log goes to ~/.dsh/logs: keep it out of the real home
const SHARED = join(tmp, 'shared')
const USERS = join(tmp, 'users')
process.env.DSH_PROJECTS_ROOT = SHARED
process.env.DSH_PROJECTS_USER_ROOT = USERS

const { buildRoutes, routeTable, buildTools, dispatch, handleMove, rootForCwd } = await import('../lib/index.js')

let failures = 0
const ok = (n) => console.log('ok  ', n)
const bad = (n, d) => { failures++; console.log('FAIL', n, d ?? '') }
const check = (n, cond, d) => (cond ? ok(n) : bad(n, d))
const eq = (n, got, want) => check(n, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`)

const URL0 = 'http://x'
/** Handle for one identity: user = name, '' / undefined = owner (no header), or a raw header string. */
function as(user, base = SHARED) {
  const headers = user === undefined ? {} : { 'x-dshpw-user': user }
  const send = async (method, path, body) => {
    const request = new Request(URL0 + path, {
      method, headers,
      body: body === undefined ? undefined : (typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body)),
    })
    const pathname = new URL(request.url).pathname
    const route = buildRoutes(base).find((r) => r.path === pathname)
    const res = await dispatch(request, route, base)
    let data = null
    try { data = await res.clone().json() } catch { /* not json */ }
    return { status: res.status, data }
  }
  return {
    get: (path) => send('GET', path),
    post: (path, body) => send('POST', path, body ?? {}),
    // tools for a chat whose cwd is `cwd` (default: the user's own dir)
    tools: (...a) => {
      const cwd = a.length ? a[0] : join(USERS, user ?? '_', 'chat')
      const list = buildTools(() => rootForCwd(cwd, base))
      return Object.fromEntries(list.map((t) => [t.name, (args) => t.execute(args ?? {})]))
    },
    move: (ctx, body) => handleMove(ctx, new Request(URL0 + '/api/deep-projects/move', { method: 'POST', headers, body: JSON.stringify(body) }), base).then(async (r) => ({ status: r.status, data: await r.json() })),
  }
}
const throwsAsync = async (n, fn) => { try { await fn(); bad(n, 'did not throw') } catch { ok(n) } }
const exists = (p) => stat(p).then(() => true, () => false)

const alice = as('alice'), bob = as('bob'), owner = as(undefined)
const aliceRoot = join(USERS, 'alice', 'projects'), bobRoot = join(USERS, 'bob', 'projects')

// 1. isolation of list ----------------------------------------------------------
const c = await alice.post('/api/deep-projects/create', { name: 'p' })
check('1 alice creates p', c.status === 200 && c.data?.project?.slug === 'p', JSON.stringify(c))
const slugs = async (h) => ((await h.get('/api/deep-projects/list')).data?.projects ?? []).map((p) => p.slug)
eq('1 alice sees p', await slugs(alice), ['p'])
eq('1 bob does not see p', await slugs(bob), [])
eq('1 owner does not see p', await slugs(owner), [])
check('1 p lives under alice root', await exists(join(aliceRoot, 'p')))
check('1 nothing in shared root', !(await exists(join(SHARED, 'p'))))

// 2. bob cannot touch alice's p -------------------------------------------------
await alice.post('/api/deep-projects/notes?slug=p', { text: 'alice secret memory' })
await writeFile(join(aliceRoot, 'p', 'knowledge', 'doc.md'), 'alice doc')
for (const [label, r] of [
  ['detail', await bob.get('/api/deep-projects/detail?slug=p')],
  ['notes', await bob.get('/api/deep-projects/notes?slug=p')],
  ['knowledge-delete', await bob.post('/api/deep-projects/knowledge-delete?slug=p&name=doc.md')],
  ['delete', await bob.post('/api/deep-projects/delete?slug=p')],
]) eq(`2 bob ${label} -> 404`, r.status, 404)
check('2 alice data intact', (await readFile(join(aliceRoot, 'p', 'knowledge', 'doc.md'), 'utf8')) === 'alice doc' &&
  (await alice.get('/api/deep-projects/notes?slug=p')).data?.notes?.includes('alice secret memory'))
check('2 bob root has no p', !(await exists(join(bobRoot, 'p'))))

// 3. uploads: whole-file and piece mode -----------------------------------------
const up = await alice.post('/api/deep-projects/knowledge-upload?slug=p&name=whole.txt', new TextEncoder().encode('whole file'))
check('3 whole-file upload ok', up.status === 200 && up.data?.done === true, JSON.stringify(up))
check('3 whole-file landed in alice root', (await readFile(join(aliceRoot, 'p', 'knowledge', 'whole.txt'), 'utf8')) === 'whole file')
// piece mode: 2 pieces of 5 bytes, send only piece 0 -> mid-upload
const piece = (idx, text) => alice.post(`/api/deep-projects/knowledge-upload?slug=p&name=big.bin&chunk=5&total=10&v=t&idx=${idx}`, new TextEncoder().encode(text))
const p0 = await piece(0, 'AAAAA')
check('3 piece 0 accepted', p0.status === 200, JSON.stringify(p0))
eq('3 bob dock empty mid-upload', (await bob.get('/api/deep-projects/uploads')).data?.uploads, [])
eq('3 owner dock empty mid-upload', (await owner.get('/api/deep-projects/uploads')).data?.uploads, [])
const adock = (await alice.get('/api/deep-projects/uploads')).data?.uploads ?? []
check('3 alice dock shows big.bin', adock.length === 1 && adock[0].name === 'big.bin' && adock[0].got === 1, JSON.stringify(adock))
await piece(1, 'BBBBB')
const fin = await alice.post('/api/deep-projects/knowledge-upload?slug=p&name=big.bin&chunk=5&total=10&v=t&finish=1')
check('3 piece upload finishes', fin.status === 200 && fin.data?.done === true, JSON.stringify(fin))
eq('3 alice dock empty after finish', (await alice.get('/api/deep-projects/uploads')).data?.uploads, [])
// bob uploading into alice's slug must not land in alice's project
const bu = await bob.post('/api/deep-projects/knowledge-upload?slug=p&name=evil.txt', new TextEncoder().encode('x'))
check('3 bob upload into p does not touch alice', !(await exists(join(aliceRoot, 'p', 'knowledge', 'evil.txt'))), JSON.stringify(bu))

// 4. tools follow the chat cwd --------------------------------------------------
await bob.post('/api/deep-projects/create', { name: 'q' })
const names = async (t) => (await t.projects_list()).projects.map((p) => p.slug)
eq('4 alice tools see only p', await names(alice.tools(join(USERS, 'alice', 'x'))), ['p'])
eq('4 bob tools see only q', await names(bob.tools(join(USERS, 'bob', 'x'))), ['q'])
for (const cwd of ['/tmp/elsewhere', SHARED, undefined, USERS, join(USERS, '.hidden', 'x')]) {
  const t = alice.tools(cwd)
  for (const [tool, args] of [['projects_list'], ['projects_create', { name: 'z' }], ['projects_read', { slug: 'p' }], ['projects_add_note', { slug: 'p', note: 'n' }], ['projects_search_knowledge', { slug: 'p', query: 'doc' }], ['projects_delete', { slug: 'p', confirm: true }]]) {
    await throwsAsync(`4 cwd ${cwd} -> ${tool} refuses`, () => t[tool](args))
  }
}
// ../ escape: users/alice/../bob/x is bob, never alice
const esc = alice.tools(join(USERS, 'alice', '..', 'bob', 'x'))
eq('4 users/alice/../bob/x -> bob only', await names(esc), ['q'])
check('4 alice project still there', (await slugs(alice)).includes('p') && !(await exists(join(bobRoot, 'p'))))
// a tool call from bob's chat cannot delete alice's p
await throwsAsync('4 bob tool delete alice slug fails', () => bob.tools().projects_delete({ slug: 'p', confirm: true }))
check('4 p survived', await exists(join(aliceRoot, 'p')))

// 5. /move -----------------------------------------------------------------------
const calls = []
const mkAgent = (cwd) => ({ session: { header: { cwd } }, runMaintenance: async (fn) => fn(new AbortController().signal) })
const agents = new Map([['s-alice', mkAgent(join(USERS, 'alice', 'chat'))]])
const mctx = { agents, workingDirectory: { defaultDirectory: join(tmp, 'default'), set: async (_a, dir) => { calls.push(dir); return dir } } }
const m1 = await bob.move(mctx, { sessionId: 's-alice', slug: 'q' })
eq('5 bob moving alice chat -> 403', m1.status, 403)
eq('5 no cwd change for bob attempt', calls, [])
const m2 = await alice.move(mctx, { sessionId: 's-alice', slug: 'p' })
check('5 alice moves own chat', m2.status === 200 && m2.data?.cwd === join(aliceRoot, 'p'), JSON.stringify(m2))
const m3 = await as('..').move(mctx, { sessionId: 's-alice', slug: 'p' })
eq('5 bad header move -> 403', m3.status, 403)

// 6. invalid header ---------------------------------------------------------------
const before = JSON.stringify(await readdir(tmp))
for (const hdr of ['../x', '.hidden', 'a/b', 'x'.repeat(65)]) {
  const r = await as(hdr).post('/api/deep-projects/create', { name: 'evil' })
  eq(`6 header ${JSON.stringify(hdr)} -> 403`, r.status, 403)
}
eq('6 whitespace header is treated as owner (no header)', (await as('   ').get('/api/deep-projects/list')).status, 200)
check('6 no write on disk', JSON.stringify(await readdir(tmp)) === before && !(await exists(join(USERS, 'x'))) && !(await exists(join(USERS, '.hidden'))) && !(await exists(join(SHARED, 'evil'))))

// 7. symlink out of knowledge/ ------------------------------------------------------
const secret = join(tmp, 'outside-secret.txt')
await writeFile(secret, 'TOP-SECRET-NEEDLE-4711')
const kdir = join(aliceRoot, 'p', 'knowledge')
await symlink(secret, join(kdir, 'link.md'))
const at = alice.tools()
const hits = JSON.stringify(await at.projects_search_knowledge({ slug: 'p', query: 'TOP-SECRET-NEEDLE-4711' }))
check('7 search does not leak symlink target', !hits.includes('TOP-SECRET-NEEDLE-4711'), hits)
// add_knowledge from the symlink (inside alice's tree): refusing or copying is fine, but the target must not be changed and no regular file may carry its content
await at.projects_add_knowledge({ slug: 'p', source: join(kdir, 'link.md') }).catch(() => {})
const regular = []
for (const f of await readdir(kdir)) { const st = await lstat(join(kdir, f)); if (st.isFile() && (await readFile(join(kdir, f), 'utf8')).includes('NEEDLE-4711')) regular.push(f) }
check('7 add_knowledge does not copy symlink target into knowledge', regular.length === 0, JSON.stringify(regular))
check('7 secret unchanged', (await readFile(secret, 'utf8')) === 'TOP-SECRET-NEEDLE-4711')

// 7b. quotas and upload caps (segment 2) ---------------------------------------------
{
  const env = (o) => { for (const [k, v] of Object.entries(o)) v === undefined ? delete process.env[k] : (process.env[k] = String(v)) }
  const U = '/api/deep-projects/knowledge-upload?slug=p'
  const parts = async (r) => (await readdir(join(r, 'p', 'knowledge'))).filter((f) => f.startsWith('.part'))
  const before = (await parts(aliceRoot)).length
  const nProj = (await slugs(alice)).length
  env({ DSH_PROJECTS_MAX_PROJECTS: nProj + 1, DSH_PROJECTS_MAX_FILE_BYTES: 500, DSH_PROJECTS_MAX_PIECE_BYTES: 100 })
  const isQ = (n, r, status = 413) => check(n, r.status === status && r.data?.ok === false && (status !== 413 || r.data?.code === 'quotaExceeded'), JSON.stringify(r))
  // project count: alice hits it, bob does not
  check('7b alice creates up to the limit', (await alice.post('/api/deep-projects/create', { name: 'q' })).status === 200)
  const over = await alice.post('/api/deep-projects/create', { name: 'r' })
  isQ('7b alice over project limit -> quotaExceeded', over)
  check('7b limit + used in response', over.data?.limit === nProj + 1 && over.data?.used === nProj + 1, JSON.stringify(over.data))
  check('7b bob unaffected by alice limit', (await bob.post('/api/deep-projects/create', { name: 'b1' })).status === 200)
  await throwsAsync('7b tool projects_create refuses over limit', () => alice.tools().projects_create({ name: 'r' }))
  eq('7b description > 500 -> 400', (await alice.post('/api/deep-projects/create', { name: 'd', description: 'x'.repeat(501) })).status, 400)
  // declared sizes: 1 TB, over file cap, over piece cap
  isQ('7b 1 TB total rejected', await alice.post(`${U}&name=huge.bin&chunk=100&total=1000000000000&v=1&idx=0`, new Uint8Array(100)))
  check('7b ... without creating files', (await parts(aliceRoot)).length === before && !(await exists(join(aliceRoot, 'p', 'knowledge', 'huge.bin'))))
  isQ('7b total over file cap', await alice.post(`${U}&name=f.bin&chunk=100&total=600&v=1&status=1`))
  isQ('7b chunk over piece cap -> 400', await alice.post(`${U}&name=f.bin&chunk=200&total=300&v=1&idx=0`, new Uint8Array(200)), 400)
  // body bigger than it declared: aborted, nothing left behind
  isQ('7b whole-file body over cap aborted', await alice.post(`${U}&name=w.bin`, new Uint8Array(150)))
  check('7b ... and no temp file', !(await exists(join(aliceRoot, 'p', 'knowledge', 'w.bin'))) && (await readdir(join(aliceRoot, 'p', 'knowledge'))).every((f) => !f.startsWith('.upload-')))
  isQ('7b piece body longer than its slot aborted', await alice.post(`${U}&name=s.bin&chunk=50&total=100&v=1&idx=0`, new Uint8Array(80)))
  // importKnowledge: single file over cap
  const bigSrc = join(aliceRoot, 'p', 'knowledge', 'src600.bin'); await writeFile(bigSrc, new Uint8Array(600))
  await throwsAsync('7b add_knowledge file over cap', () => alice.tools().projects_add_knowledge({ slug: 'p', source: bigSrc }))
  // byte quota: alice full, bob fine
  env({ DSH_PROJECTS_MAX_PROJECTS: undefined, DSH_PROJECTS_MAX_FILE_BYTES: undefined, DSH_PROJECTS_MAX_PIECE_BYTES: undefined, DSH_PROJECTS_QUOTA_BYTES: 1000 })
  await writeFile(join(aliceRoot, 'p', 'knowledge', 'filler.bin'), new Uint8Array(2000)) // alice already over (cache fills on first check)
  isQ('7b alice over byte quota', await alice.post(`${U}&name=n.bin&chunk=50&total=100&v=1&idx=0`, new Uint8Array(50)))
  await bob.post('/api/deep-projects/create', { name: 'bq' })
  check('7b bob under quota uploads', (await bob.post('/api/deep-projects/knowledge-upload?slug=b1&name=ok.txt', new Uint8Array(100))).status === 200)
  const lst = (await alice.get('/api/deep-projects/list')).data
  check('7b /list has usage', lst?.usage?.bytes > 1000 && lst.usage.limits.bytes === 1000 && lst.usage.projects === lst.projects.length, JSON.stringify(lst?.usage))
  env({ DSH_PROJECTS_QUOTA_BYTES: undefined })
  check('7b limits off: upload ok again', (await alice.post(`${U}&name=n2.bin`, new Uint8Array(100))).status === 200)
  check('7b limits off: /list usage bytes null', (await alice.get('/api/deep-projects/list')).data?.usage?.bytes === null)
}

// 7c. segment 3: delete route 409 while a chat is inside, ?force=1 deletes -----------------
{
  await alice.post('/api/deep-projects/create', { name: 'busy' })
  const live = { roots: () => [mkAgent(join(aliceRoot, 'busy', 'sub'))] }
  const del = async (q) => {
    const request = new Request(URL0 + '/api/deep-projects/delete?slug=busy' + q, { method: 'POST', headers: { 'x-dshpw-user': 'alice' } })
    const route = routeTable({ agents: live, base: SHARED }).find((r) => r.path === '/api/deep-projects/delete')
    const res = await dispatch(request, route, SHARED)
    return { status: res.status, data: await res.json() }
  }
  const r1 = await del('')
  check('7b delete with live chat -> 409 inUse', r1.status === 409 && r1.data.code === 'inUse' && r1.data.chats === 1, JSON.stringify(r1))
  check('7b project survived', await exists(join(aliceRoot, 'busy')))
  const r2 = await del('&force=1')
  check('7b force=1 deletes', r2.status === 200 && !(await exists(join(aliceRoot, 'busy'))), JSON.stringify(r2))
  const big = await alice.post('/api/deep-projects/instructions?slug=p', { text: 'x'.repeat(33 * 1024) })
  eq('7b 33 KB instructions -> 413', big.status, 413)
  const okk = await alice.post('/api/deep-projects/instructions?slug=p', { text: 'x'.repeat(31 * 1024) })
  eq('7b 31 KB instructions -> 200', okk.status, 200)
}

// 8. unscoped mode ------------------------------------------------------------------
delete process.env.DSH_PROJECTS_USER_ROOT
const un = as('alice') // header present but env unset: ignored
const uc = await un.post('/api/deep-projects/create', { name: 'shared-p' })
check('8 unscoped create ok', uc.status === 200, JSON.stringify(uc))
check('8 landed in shared root', await exists(join(SHARED, 'shared-p')))
eq('8 header ignored: owner sees same list', await slugs(owner), await slugs(un))
eq('8 garbage header ignored too', (await as('../../etc').get('/api/deep-projects/list')).status, 200)
eq('8 tools use shared root from any cwd', (await buildTools(() => rootForCwd('/anywhere', SHARED)).find((t) => t.name === 'projects_list').execute({})).projects.map((p) => p.slug), ['shared-p'])
const m8 = await as('bob').move({ agents: new Map([['s', mkAgent('/anywhere')]]), workingDirectory: mctx.workingDirectory }, { sessionId: 's', slug: 'shared-p' })
check('8 unscoped move uses shared root', m8.status === 200 && m8.data?.cwd === join(SHARED, 'shared-p'), JSON.stringify(m8))

console.log(failures ? `\n${failures} FAILED` : '\nall multiuser tests passed')
process.exit(failures ? 1 : 0)
