// Retire a gateway user's data: node scripts/purge-user.mjs <name> [--apply]
// Dry-run by default. --apply MOVES <userRoot>/<name> to <userRoot>/.trash/<name>-<timestamp> (never deletes).
// Needs DSH_PROJECTS_USER_ROOT (same value the server uses).
import { readdir, stat, rename, mkdir, lstat } from 'node:fs/promises'
import { join, resolve, dirname } from 'node:path'
import { USER_NAME_RE } from '../lib/index.js'

const args = process.argv.slice(2)
const apply = args.includes('--apply')
const name = args.find((a) => !a.startsWith('--')) ?? ''
const ur = process.env.DSH_PROJECTS_USER_ROOT?.trim()
const die = (m) => { console.error(m); process.exit(1) }

if (!ur) die('DSH_PROJECTS_USER_ROOT is not set')
if (!USER_NAME_RE.test(name) || name === '.' || name === '..' || name.startsWith('.')) die(`refusing: invalid user name ${JSON.stringify(name)}`)
const root = resolve(ur)
const dir = resolve(root, name)
if (dirname(dir) !== root) die('refusing: not a direct child of the user root')
const st = await lstat(dir).catch(() => null)
if (!st || !st.isDirectory() || st.isSymbolicLink()) die(`refusing: ${dir} is not a plain directory`)

async function size(p) {
  const s = await lstat(p)
  if (!s.isDirectory()) return s.size
  let n = 0
  for (const e of await readdir(p)) n += await size(join(p, e))
  return n
}
const projects = (await readdir(join(dir, 'projects')).catch(() => [])).filter((e) => !e.startsWith('.')).length
console.log(`${dir}: ${projects} project(s), ${(await size(dir)/1024).toFixed(1)} KiB`)
if (!apply) { console.log('dry-run: nothing changed. Re-run with --apply to move it to .trash.'); process.exit(0) }
const dest = join(root, '.trash', `${name}-${new Date().toISOString().replace(/[:.]/g, '-')}`)
await mkdir(dirname(dest), { recursive: true })
await rename(dir, dest)
console.log('moved to', dest)
