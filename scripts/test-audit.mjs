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
const LOGS = join(process.env.HOME, '.dsh/logs')
const LOG = join(LOGS, 'deep-projects-audit.alice.log')
const { buildRoutes, buildTools, dispatch, rootForCwd } = await import('../lib/index.js')

let failures = 0
const check = (n, c, d) => { if (c) console.log('ok  ', n); else { failures++; console.log('FAIL', n, d ?? '') } }
// per-user files: lines(user) reads one, lines() all of them
const lines = async (user) => {
  const files = user ? [user === 'owner' ? 'deep-projects-audit.log' : `deep-projects-audit.${user}.log`] : (await readdir(LOGS).catch(() => [])).filter((f) => /^deep-projects-audit(\..+)?\.log$/.test(f))
  return (await Promise.all(files.map((f) => readFile(join(LOGS, f), 'utf8').catch(() => '')))).join('').split('\n').filter(Boolean).map((l) => JSON.parse(l))
}
const CANARY = 'CANARY-SECRET-TEXT'

const send = async (user, method, path, body) => {
  const request = new Request('http://x' + path, { method, headers: user ? { 'x-dshpw-user': user } : {}, body: body === undefined ? undefined : JSON.stringify(body) })
  const route = buildRoutes(SHARED).find((r) => r.path === new URL(request.url).pathname)
  return (await dispatch(request, route, SHARED)).status
}
const P = '/api/deep-projects/'
// expect exactly one new line with action/user/via after running fn
async function one(n, fn, action, user, via = 'route') {
  const before = (await lines(user)).length
  const all = (await lines()).length
  await fn()
  const l = (await lines(user)).slice(before)
  const label = user === 'owner' ? 'owner' : `sub:${user}`
  check(`${n}: one ${action} line for ${label}`, l.length === 1 && (await lines()).length === all + 1 && l[0].action === action && l[0].user === label && l[0].via === via, JSON.stringify(l))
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

check('no body/memory text in the log', !(await Promise.all((await readdir(LOGS)).map((f) => readFile(join(LOGS, f), 'utf8')))).join('').includes(CANARY))
// one user cannot evict another's history: flood alice past the rotation size, bob's file is untouched
await send('bob', 'POST', P + 'create', { name: 'bobp' })
const bobBefore = await readFile(join(LOGS, 'deep-projects-audit.bob.log'), 'utf8')
for (let i = 0; i < 3; i++) await send('alice', 'POST', P + 'note?slug=p2', { text: 'x' }) // slug gone: nothing logged
const { appendFile } = await import('node:fs/promises')
await appendFile(LOG, 'x'.repeat(1_100_000) + '\n')
await send('alice', 'POST', P + 'create', { name: 'flood' })
check('alice log rotated', (await readdir(LOGS)).includes('deep-projects-audit.alice.log.1'))
check("bob's history untouched by alice's rotation", (await readFile(join(LOGS, 'deep-projects-audit.bob.log'), 'utf8')) === bobBefore)

// unwritable log: request still succeeds
await rm(join(process.env.HOME, '.dsh'), { recursive: true })
await mkdir(join(process.env.HOME, '.dsh'), { recursive: true })
await rm(join(process.env.HOME, '.dsh'), { recursive: true })
await (await import('node:fs/promises')).writeFile(join(process.env.HOME, '.dsh'), 'file, not dir')
check('unwritable audit log does not fail the request', (await send('alice', 'POST', P + 'create', { name: 'q' })) === 200)

// purge-user
const run = (...a) => spawnSync('node', ['scripts/purge-user.mjs', ...a], { env: process.env, encoding: 'utf8' })
check('dry-run lists', /2 project/.test(run('alice').stdout), run('alice').stderr)
check('dry-run changes nothing', !!(await stat(join(USERS, 'alice')).catch(() => null)))
for (const bad of ['..', '.', '../x', '.trash', 'a/b']) check(`refuses ${bad}`, run(bad).status !== 0)
check('refuses missing user', run('ghost').status !== 0)
const r = run('alice', '--apply')
check('apply moves to .trash', r.status === 0 && !(await stat(join(USERS, 'alice')).catch(() => null)) && (await readdir(join(USERS, '.trash'))).some((d) => d.startsWith('alice-')), r.stdout + r.stderr)

console.log(failures ? `\n${failures} FAILED` : '\nall audit tests passed')
process.exit(failures ? 1 : 0)
