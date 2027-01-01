import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'

export const SEARCHABLE_EXTENSIONS = new Set(['.md', '.txt', '.rst', '.tex', '.html', '.htm', '.org', '.pdf'])
const PDF_MAX_BUFFER = 64 * 1024 * 1024
/** Extracted text indexed per file; the rest is dropped. */
const MAX_TEXT = 20 * 1024 * 1024

const pdfToText = (src: string) => new Promise<string>((res, rej) =>
  execFile('pdftotext', ['-layout', src, '-'], { maxBuffer: PDF_MAX_BUFFER, timeout: 50_000, killSignal: 'SIGKILL' }, (e, out) =>
    e ? rej(/maxBuffer/.test(e.message) ? new Error('pdf text larger than 64 MB') : e) : res(out)))

/** Plain text of a document (PDFs through pdftotext), capped at MAX_TEXT characters. */
export async function readDocumentText(src: string, path: string): Promise<string> {
  const text = path.toLowerCase().endsWith('.pdf') ? await pdfToText(src) : await readFile(src, 'utf8')
  return text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text
}
