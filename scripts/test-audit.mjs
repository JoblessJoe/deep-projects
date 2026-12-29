// Audit log + purge-user script. Run: node scripts/test-audit.mjs
import { mkdtemp, mkdir, readFile, readdir, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

console.error = () => {}
const tmp = await mkdtemp(join(tmpdir(), 'dp-audit-'))
process.env.HOME = join(tmp, 'home')
const SHARED = join(tmp, 'shared'), USERS = join(tmp, 'users')
process.env.DSH_PROJECTS_ROOT = SHARED
process.env.DSH_PROJECTS_USER_ROOT = USERS
const LOG = join(process.env.HOME, '.dsh/logs/deep-projects-audit.log')
const { buildRoutes, buildTools, dispatch, rootForCwd } = await import('../lib/index.js')

let failures = 0
const check = (n, c, d) => { if (c) console.log('ok  ', n); else { failures++; console.log('FAIL', n, d ?? '') } }
const lines = async () => (await readFile(LOG, 'utf8').catch(() => '')).split('\n').filter(Boolean).map((l) => JSON.parse(l))
const CANARY = 'CANARY-SECRET-TEXT'

const send = async (user, method, path, body) => {
  const request = new Request('http://x' + path, { method, headers: user ? { 'x-dshpw-user': user } : {}, body: body === undefined ? undefined : JSON.stringify(body) })
  const route = buildRoutes(SHARED).find((r) => r.path === new URL(request.url).pathname)
  return (await dispatch(request, route, SHARED)).status
}
const P = '/api/deep-projects/'
// expect exactly one new line with action/user/via after running fn
async function one(n, fn, action, user, via = 'route') {
  const before = (await lines()).length
  await fn()
  const l = (await lines()).slice(before)
  check(`${n}: one ${action} line for ${user}`, l.length === 1 && l[0].action === action && l[0].user === user && l[0].via === via, JSON.stringify(l))
}

await one('create', () => send('alice', 'POST', P + 'create', { name: 'p', description: CANARY }), 'create', 'alice')
await one('instructions', () => send('alice', 'POST', P + 'instructions?slug=p', { text: CANARY }), 'instructions', 'alice')
await one('memory-set', () => send('alice', 'POST', P + 'notes?slug=p', { text: '- ' + CANARY }), 'memory-set', 'alice')
await one('note', () => send('alice', 'POST', P + 'note?slug=p', { text: CANARY }), 'note', 'alice')
await one('goal', () => send('alice', 'POST', P + 'rename?slug=p', { goal: CANARY }), 'goal', 'alice')
await one('rename', () => send('alice', 'POST', P + 'rename?slug=p', { name: 'p2' }), 'rename', 'alice')
await one('star', () => send('alice', 'POST', P + 'star?slug=p', { starred: true }), 'star', 'alice')
await one('archive', () => send('alice', 'POST', P + 'archive?slug=p', { archived: true }), 'archive', 'alice')
await one('knowledge-upload', () => send('alice', 'POST', P + 'knowledge-upload?slug=p&name=a.md', 'x'), 'knowledge-upload', 'alice')
await one('knowledge-delete', () => send('alice', 'POST', P + 'knowledge-delete?slug=p&name=a.md'), 'knowledge-delete', 'alice')
await one('delete', () => send('alice', 'POST', P + 'delete?slug=p'), 'delete', 'alice')
await one('owner create', () => send(undefined, 'POST', P + 'create', { name: 'o' }), 'create', 'owner')

// failed requests write nothing
let b = (await lines()).length
await send('alice', 'POST', P + 'delete?slug=nope')
await send('alice', 'POST', P + 'note?slug=../x', { text: 'x' })
check('failed requests not logged', (await lines()).length === b)

// tools
const t = Object.fromEntries(buildTools(() => rootForCwd(join(USERS, 'bob', 'chat'), SHARED)).map((x) => [x.name, (a) => x.execute(a)]))
await one('tool create', () => t.projects_create({ name: 'tp' }), 'create', 'bob', 'tool')
await one('tool note', () => t.projects_add_note({ slug: 'tp', text: CANARY }), 'note', 'bob', 'tool')
await one('tool memory-set', () => t.projects_set_memory({ slug: 'tp', text: '- ' + CANARY }), 'memory-set', 'bob', 'tool')
await one('tool instructions', () => t.projects_update({ slug: 'tp', instructions: CANARY }), 'instructions', 'bob', 'tool')
await one('tool goal', () => t.projects_update({ slug: 'tp', goal: CANARY }), 'goal', 'bob', 'tool')
await one('tool rename', () => t.projects_update({ slug: 'tp', name: 'tp2', description: 'd' }), 'rename', 'bob', 'tool')
await one('tool star', () => t.projects_update({ slug: 'tp', pinned: true }), 'star', 'bob', 'tool')
await one('tool archive', () => t.projects_update({ slug: 'tp', archived: true }), 'archive', 'bob', 'tool')
await one('tool import', () => t.projects_add_knowledge({ slug: 'tp', source: join(USERS, 'bob', 'projects', 'tp', 'AGENTS.md') }), 'knowledge-import', 'bob', 'tool')
await one('tool delete', () => t.projects_delete({ slug: 'tp', confirm: true }), 'delete', 'bob', 'tool')

check('no body/memory text in the log', !(await readFile(LOG, 'utf8')).includes(CANARY))

// unwritable log: request still succeeds
await rm(join(process.env.HOME, '.dsh'), { recursive: true })
await mkdir(join(process.env.HOME, '.dsh'), { recursive: true })
await rm(join(process.env.HOME, '.dsh'), { recursive: true })
await (await import('node:fs/promises')).writeFile(join(process.env.HOME, '.dsh'), 'file, not dir')
check('unwritable audit log does not fail the request', (await send('alice', 'POST', P + 'create', { name: 'q' })) === 200)

// purge-user
const run = (...a) => spawnSync('node', ['scripts/purge-user.mjs', ...a], { env: process.env, encoding: 'utf8' })
check('dry-run lists', /1 project/.test(run('alice').stdout), run('alice').stderr)
check('dry-run changes nothing', !!(await stat(join(USERS, 'alice')).catch(() => null)))
for (const bad of ['..', '.', '../x', '.trash', 'a/b']) check(`refuses ${bad}`, run(bad).status !== 0)
check('refuses missing user', run('ghost').status !== 0)
const r = run('alice', '--apply')
check('apply moves to .trash', r.status === 0 && !(await stat(join(USERS, 'alice')).catch(() => null)) && (await readdir(join(USERS, '.trash'))).some((d) => d.startsWith('alice-')), r.stdout + r.stderr)

console.log(failures ? `\n${failures} FAILED` : '\nall audit tests passed')
process.exit(failures ? 1 : 0)
