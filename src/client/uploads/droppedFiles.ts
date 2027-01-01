import { en } from '../locales'
import { en } from '../locales.js'

export type FileToUpload = { file: File; path: string }

/** Files of a drop event; dropped folders are walked through the entries API (paths keep the folder structure). */
export async function collectDroppedFiles(dt: DataTransfer): Promise<FileToUpload[]> {
  const entries = Array.from(dt.items ?? []).map(i => (i as any).webkitGetAsEntry?.()).filter(Boolean)
  const items: FileToUpload[] = []
  if (entries.length) for (const en of entries) await walkEntry(en, '', items)
  else for (const f of Array.from(dt.files)) items.push({ file: f, path: f.name })
  return items
}

async function walkEntry(entry: any, prefix: string, out: FileToUpload[]): Promise<void> {
  if (entry.isFile) {
    const file: File = await new Promise((res, rej) => entry.file(res, rej))
    out.push({ file, path: prefix + entry.name })
  } else if (entry.isDirectory) {
    const reader = entry.createReader()
    for (;;) { // readEntries returns batches until empty
      const batch: any[] = await new Promise((res, rej) => reader.readEntries(res, rej))
      if (!batch.length) break
      for (const c of batch) await walkEntry(c, prefix + entry.name + '/', out)
    }
  }
}
