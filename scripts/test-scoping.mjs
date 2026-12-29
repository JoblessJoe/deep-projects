// Per-user scoping tests (FINDING 5 of the 2026-12-28 review).
// Covers rootForRequest / rootForCwd / the tools' refusal path. Run: node scripts/test-scoping.mjs
import { rootForRequest, rootForCwd, buildTools, InvalidUserError } from '../lib/index.js'
import { join } from 'node:path'
import { createHmac } from 'node:crypto'
import { tmpdir } from 'node:os'

let failures = 0
const ok = (name) => console.log('ok  ', name)
const fail = (name, detail) => { failures++; console.log('FAIL', name, detail) }
const eq = (name, got, want) => (got === want ? ok(name) : fail(name, `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`))
const throws = async (name, fn) => { try { await fn(); fail(name, 'did not throw') } catch { ok(name) } }

const BASE = '/shared/projects'
const UR = join(tmpdir(), 'dp-scope-test-userroot')
const req = (headers = {}) => new Request('http://x/api/deep-projects/list', { headers })

// --- 1. env unset: everything is the shared root, header ignored -----------------
delete process.env.DSH_PROJECTS_USER_ROOT
eq('unset env: no header -> base', rootForRequest(req(), BASE), BASE)
eq('unset env: header ignored', rootForRequest(req({ 'x-dshpw-user': 'alice' }), BASE), BASE)
eq('unset env: garbage header ignored', rootForRequest(req({ 'x-dshpw-user': '../../etc' }), BASE), BASE)
eq('unset env: rootForCwd -> base', rootForCwd('/anywhere', BASE), BASE)
eq('unset env: rootForCwd(undefined) -> base', rootForCwd(undefined, BASE), BASE)

// --- 2. env set: header selects the user root ------------------------------------
process.env.DSH_PROJECTS_USER_ROOT = UR
eq('set env: valid header -> user root', rootForRequest(req({ 'x-dshpw-user': 'alice' }), BASE), join(UR, 'alice', 'projects'))
eq('set env: no header -> base (owner)', rootForRequest(req(), BASE), BASE)
try { rootForRequest(req({ 'x-dshpw-user': '   ' }), BASE); throw new Error('no throw') } catch (e) { if (e.name !== 'InvalidUserError') throw e }
console.log('ok   set env: blank header -> InvalidUserError (never owner)')
// invalid names must throw InvalidUserError, never fall back to base
for (const bad of ['..', '../x', '.hidden', 'a/b', 'a b', 'ünïcode', 'x'.repeat(65)]) {
  try { rootForRequest(req({ 'x-dshpw-user': bad }), BASE); fail(`set env: invalid name ${JSON.stringify(bad)} throws`, 'no throw') }
  catch (e) { e instanceof InvalidUserError ? ok(`set env: invalid name ${JSON.stringify(bad)} -> InvalidUserError`) : fail(`set env: invalid name ${JSON.stringify(bad)}`, String(e)) }
}
// boundary: 64 chars valid, leading dot rejected
eq('set env: 64-char name ok', rootForRequest(req({ 'x-dshpw-user': 'a'.repeat(64) }), BASE), join(UR, 'a'.repeat(64), 'projects'))
try { rootForRequest(req({ 'x-dshpw-user': '.alice' }), BASE); fail('set env: leading dot rejected', 'no throw') } catch { ok('set env: leading dot rejected') }
// trailing slashes in the env value must not break the prefix logic
process.env.DSH_PROJECTS_USER_ROOT = UR + '///'
eq('set env: trailing slashes normalized', rootForRequest(req({ 'x-dshpw-user': 'bob' }), BASE), join(UR, 'bob', 'projects'))
process.env.DSH_PROJECTS_USER_ROOT = UR

// --- 3. rootForCwd: agent tools follow the chat's folder --------------------------
eq('cwd in user scope -> user root', rootForCwd(join(UR, 'alice', 'docs'), BASE), join(UR, 'alice', 'projects'))
eq('cwd = user root exactly -> null (no name segment)', rootForCwd(UR, BASE), null)
eq('cwd outside user root -> null (refuse, never base)', rootForCwd('/home/u/elsewhere', BASE), null)
eq('cwd undefined -> null', rootForCwd(undefined, BASE), null)
eq('cwd with invalid name segment -> null', rootForCwd(join(UR, '..', 'x'), BASE), null)
eq('cwd sibling-prefix attack -> null', rootForCwd(UR + '-evil/alice/docs', BASE), null)

// --- 4. tools refuse instead of touching the shared root --------------------------
const tools = buildTools(() => null)
const list = tools.find((t) => t.name === 'projects_list')
await throws('scoped-out chat: projects_list refuses', () => list.execute({}))
const del = tools.find((t) => t.name === 'projects_delete')
await throws('scoped-out chat: projects_delete refuses', () => del.execute({ slug: 'x', confirm: true }))
// backwards compat: a plain string root still works
const plain = buildTools(BASE)
eq('buildTools(string) still accepted', typeof plain.find((t) => t.name === 'projects_list').execute, 'function')

// --- signed header (DSH_PROJECTS_HEADER_SECRET) ---------------------------------
process.env.DSH_PROJECTS_USER_ROOT = UR
process.env.DSH_PROJECTS_HEADER_SECRET = 's3cret'
const sig = (name, minuteOffset = 0, secret = 's3cret') =>
  createHmac('sha256', secret).update(`${name}\n${Math.floor(Date.now() / 60000) + minuteOffset}`).digest('hex')
const signed = (name, s) => req({ 'x-dshpw-user': name, ...(s ? { 'x-dshpw-sig': s } : {}) })
const rejects = (name, r) => { try { rootForRequest(r, BASE); fail(name, 'no throw') } catch (e) { e instanceof InvalidUserError ? ok(name) : fail(name, String(e)) } }
eq('sig: good sig ok', rootForRequest(signed('alice', sig('alice')), BASE), join(UR, 'alice', 'projects'))
eq('sig: previous minute ok', rootForRequest(signed('alice', sig('alice', -1)), BASE), join(UR, 'alice', 'projects'))
eq('sig: next minute ok', rootForRequest(signed('alice', sig('alice', 1)), BASE), join(UR, 'alice', 'projects'))
rejects('sig: missing sig -> 403', signed('alice'))
rejects('sig: wrong secret -> 403', signed('alice', sig('alice', 0, 'other')))
rejects('sig: sig for another name -> 403', signed('alice', sig('bob')))
rejects('sig: stale minute (-2) -> 403', signed('alice', sig('alice', -2)))
rejects('sig: future minute (+2) -> 403', signed('alice', sig('alice', 2)))
rejects('sig: garbage sig -> 403', signed('alice', 'zz'))
eq('sig: no user header -> base (owner)', rootForRequest(req(), BASE), BASE)
delete process.env.DSH_PROJECTS_HEADER_SECRET
eq('sig: secret unset -> header trusted', rootForRequest(signed('alice'), BASE), join(UR, 'alice', 'projects'))

console.log(failures === 0 ? '\nALL SCOPING TESTS PASSED' : `\n${failures} SCOPING TEST(S) FAILED`)
process.exit(failures === 0 ? 0 : 1)
