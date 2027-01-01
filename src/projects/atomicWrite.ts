import { writeFile, rename } from 'node:fs/promises'

/** Atomic write: a crash mid-write leaves the old file, never a truncated one. */
export async function writeFileAtomically(path: string, data: string): Promise<void> {
  const tmp = `${path}.${process.pid}.tmp`
  await writeFile(tmp, data)
  await rename(tmp, path)
}
