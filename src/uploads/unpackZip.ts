import { rm, stat } from 'node:fs/promises'
import { checkFileSize, checkQuota, invalidateUsage } from '../quota/index.js'

/** Unpack <name>.zip into <name>/ and drop the archive. The unpacked size is checked against the
 *  quota first, and on any failure the archive and partial output are removed (a retried finish must
 *  not report success for a zip that was never unpacked). */
export async function unpackZip(dest: string, root: string): Promise<void> {
  const { execFile } = await import('node:child_process')
  const { promisify } = await import('node:util')
  const run = promisify(execFile)
  const out = dest.slice(0, -4)
  try {
    const { stdout } = await run('python3', ['-c', 'import sys,zipfile;print(sum(i.file_size for i in zipfile.ZipFile(sys.argv[1]).infolist()))', dest])
    const unpacked = Number(stdout.trim())
    if (!Number.isFinite(unpacked)) throw new Error('cannot read zip')
    checkFileSize(unpacked)
    await checkQuota(root, unpacked - (await stat(dest)).size)
    await run('python3', ['-m', 'zipfile', '-e', dest, out])
  } catch (e) {
    await rm(out, { recursive: true, force: true })
    throw e
  } finally {
    await rm(dest, { force: true })
    invalidateUsage(root)
  }
}
