// Shared projects (segment 7, read-only v1): member vs non-member vs owner, routes and tools.
// Run: node scripts/test-shared.mjs
import { mkdtemp, writeFile, readFile, readdir, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

console.error = () => {}
const tmp = await mkdtemp(join(tmpdir(), 'dp-sh-'))
process.env.HOME = join(tmp, 'home')
const SHARED = join(tmp, 'shared'), USERS = join(tmp, 'users')
process.env.DSH_PROJECTS_ROOT = SHARED
process.env.DSH_PROJECTS_USER_ROOT = USERS
process.env.DSH_PROJECTS_SHARING = '1'
const { buildRoutes, buildTools, dispatch, rootForCwd } = await import('../lib/index.js')

let failures = 0
const check = (n, c, d) => { if (c) console.log('ok  ', n); else { failures++; console.log('FAIL', n, d ?? '') } }
const eq = (n, got, want) => check(n, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`)
const as = (user) => {
  const send = async (method, path, body) => {
    const request = new Request('http://x' + path, { method, headers: { 'x-dshpw-user': user }, body: body === undefined ? undefined : typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body) })
    const route = buildRoutes(SHARED).find((r) => r.path === new URL(request.url).pathname)
    const res = await dispatch(request, route, SHARED)
    return { status: res.status, data: await res.clone().json().catch(() => null) }
  }
  const tools = Object.fromEntries(buildTools(() => rootForCwd(join(USERS, user, 'chat'), SHARED)).map((t) => [t.name, (a) => t.execute(a ?? {})]))
  return { get: (p) => send('GET', p), post: (p, b) => send('POST', p, b ?? {}), tools }
}
const throws = async (n, fn) => { try { await fn(); check(n, false, 'did not throw') } catch { check(n, true) } }
const snap = async (dir) => { const out = []; for (const e of await readdir(dir, { recursive: true })) { const s = await stat(join(dir, e)); out.push(e + ':' + (s.isFile() ? await readFile(join(dir, e), 'utf8') : 'd')) } return out.sort().join('|') }
const P = '/api/deep-projects'
const alice = as('alice'), bob = as('bob'), eve = as('eve')
const aroot = join(USERS, 'alice', 'projects')

await alice.post(`${P}/create`, { name: 'p' })
await alice.post(`${P}/notes?slug=p`, { text: '- alice memory' })
await writeFile(join(aroot, 'p', 'knowledge', 'doc.md'), 'the quick zebra jumps')

// before sharing: nobody else sees it
eq('pre bob detail 404', (await bob.get(`${P}/detail?slug=alice:p`)).status, 404)
eq('list tells the client sharing is on', (await bob.get(`${P}/list`)).data.sharing, true)
eq('pre bob list shared empty', (await bob.get(`${P}/list`)).data.shared, [])
await throws('pre bob tool read refuses', () => bob.tools.projects_read({ slug: 'alice:p' }))

// owner shares; only owner may manage
eq('non-member cannot share alice:p', (await bob.post(`${P}/share?slug=alice:p`, { user: 'bob', role: 'read' })).status, 404)
eq('bob cannot share own nonexistent p', (await bob.post(`${P}/share?slug=p`, { user: 'eve', role: 'read' })).status, 404)
eq('bad role 400', (await alice.post(`${P}/share?slug=p`, { user: 'bob', role: 'write' })).status, 400)
eq('bad user 400', (await alice.post(`${P}/share?slug=p`, { user: '../x', role: 'read' })).status, 400)
eq('self share 400', (await alice.post(`${P}/share?slug=p`, { user: 'alice', role: 'read' })).status, 400)
eq('alice shares with bob', (await alice.post(`${P}/share?slug=p`, { user: 'bob', role: 'read' })).data.members, [{ user: 'bob', role: 'read' }])

// member reads
const d = await bob.get(`${P}/detail?slug=alice:p`)
check('bob detail ok, role read, no path', d.status === 200 && d.data.project.role === 'read' && d.data.project.path === undefined, JSON.stringify(d))
check('bob notes read', (await bob.get(`${P}/notes?slug=alice:p`)).data.notes.includes('alice memory'))
eq('bob list shared', (await bob.get(`${P}/list`)).data.shared.map((s) => s.ref), ['alice:p'])
eq('bob own list unchanged', (await bob.get(`${P}/list`)).data.projects, [])
check('bob tool list shared', (await bob.tools.projects_list()).shared.length === 1)
check('bob tool read', (await bob.tools.projects_read({ slug: 'alice:p' })).memory.includes('alice memory'))
const s = await bob.tools.projects_search_knowledge({ slug: 'alice:p', query: 'zebra' })
check('bob tool search finds doc', s.hits.length > 0 && s.hits[0].file.includes('doc.md'), JSON.stringify(s))

// non-members see nothing
eq('eve detail 404', (await eve.get(`${P}/detail?slug=alice:p`)).status, 404)
eq('eve list shared empty', (await eve.get(`${P}/list`)).data.shared, [])
await throws('eve tool search refuses', () => eve.tools.projects_search_knowledge({ slug: 'alice:p', query: 'zebra' }))

// member writes: refused, disk unchanged
const before = await snap(aroot)
const wr = [
  ['notes POST', bob.post(`${P}/notes?slug=alice:p`, { text: 'x' })],
  ['note', bob.post(`${P}/note?slug=alice:p`, { text: 'x' })],
  ['instructions', bob.post(`${P}/instructions?slug=alice:p`, { text: 'x' })],
  ['rename', bob.post(`${P}/rename?slug=alice:p`, { name: 'x' })],
  ['star', bob.post(`${P}/star?slug=alice:p`, { starred: true })],
  ['archive', bob.post(`${P}/archive?slug=alice:p`, { archived: true })],
  ['delete', bob.post(`${P}/delete?slug=alice:p&force=1`)],
  ['upload', bob.post(`${P}/knowledge-upload?slug=alice:p&name=e.txt`, new TextEncoder().encode('x'))],
  ['kdelete', bob.post(`${P}/knowledge-delete?slug=alice:p&name=doc.md`)],
  ['share', bob.post(`${P}/share?slug=alice:p`, { user: 'eve', role: 'read' })],
]
for (const [n, p] of wr) { const r = await p; check(`bob ${n} -> 403`, r.status === 403, String(r.status)) }
for (const [n, a] of [['projects_add_note', { slug: 'alice:p', text: 'x' }], ['projects_set_memory', { slug: 'alice:p', text: 'x' }], ['projects_update', { slug: 'alice:p', goal: 'x' }], ['projects_delete', { slug: 'alice:p', confirm: true }], ['projects_add_knowledge', { slug: 'alice:p', source: join(USERS, 'bob', 'x') }]]) {
  await throws(`bob tool ${n} refuses`, () => bob.tools[n](a))
}
eq('alice tree unchanged after bob writes', await snap(aroot), before)
check('bob tree has no projects', !(await stat(join(USERS, 'bob', 'projects', 'p')).then(() => true, () => false)))

// traversal / malformed refs
for (const ref of ['alice:../p', '../alice:p', 'alice:p/../p', 'alice:', ':p', 'alice:p:p', 'al/ice:p', 'alice:.hidden']) {
  eq(`ref ${ref} -> not served`, [200].includes((await bob.get(`${P}/detail?slug=${encodeURIComponent(ref)}`)).status), false)
  await throws(`ref ${ref} tool refuses`, () => bob.tools.projects_read({ slug: ref }))
}

// revoke is immediate
await alice.post(`${P}/share?slug=p`, { user: 'bob', role: null })
eq('after revoke detail 404', (await bob.get(`${P}/detail?slug=alice:p`)).status, 404)
await throws('after revoke tool refuses', () => bob.tools.projects_read({ slug: 'alice:p' }))
eq('after revoke list empty', (await bob.get(`${P}/list`)).data.shared, [])

// owner keeps working normally (quota/audit paths untouched)
check('alice still writes', (await alice.post(`${P}/note?slug=p`, { text: 'more' })).status === 200)
const audit = await readFile(join(tmp, 'home', '.dsh', 'logs', 'deep-projects-audit.alice.log'), 'utf8')
check('audit has share + no bob entries', audit.includes('"action":"share"') && !audit.includes('"user":"sub:bob"') && !(await stat(join(tmp, 'home', '.dsh', 'logs', 'deep-projects-audit.bob.log')).catch(() => null)), audit)

// sharing off: ':' slugs behave as before, no shared field
process.env.DSH_PROJECTS_SHARING = '0'
await alice.post(`${P}/share?slug=p`, { user: 'bob', role: 'read' }).then((r) => eq('off: share route 403', r.status, 403))
eq('off: no shared field', (await bob.get(`${P}/list`)).data.shared, undefined)
eq('off: alice:p -> 400', (await bob.get(`${P}/detail?slug=alice:p`)).status, 400)

console.log(failures ? `\n${failures} FAILED` : '\nall shared tests passed')
process.exit(failures ? 1 : 0)
