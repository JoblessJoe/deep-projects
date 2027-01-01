import { UPLOAD_SERVER_WORK_MS, UPLOAD_STALL_MS } from './uploadConstants.js'

export function sendWithXhr(
  url: string, body: Blob | null, onProgress: (n: number) => void, live: Set<XMLHttpRequest>,
): Promise<{ status: number; json: any }> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest()
    let timer: ReturnType<typeof setTimeout>
    const arm = (ms: number): void => { clearTimeout(timer); timer = setTimeout(() => x.abort(), ms) }
    const end = (): void => { clearTimeout(timer); live.delete(x) }
    live.add(x)
    x.open('POST', url)
    x.upload.onprogress = (e) => { arm(UPLOAD_STALL_MS); onProgress(e.loaded) }
    x.upload.onload = () => arm(UPLOAD_SERVER_WORK_MS)
    x.onerror = () => { end(); reject(new Error('network error')) }
    x.onabort = () => { end(); reject(new Error('stalled or cancelled')) }
    x.onload = () => {
      end()
      let json: any = null
      try { json = JSON.parse(x.responseText) } catch { /* proxy error page */ }
      resolve({ status: x.status, json })
    }
    arm(UPLOAD_STALL_MS)
    x.send(body)
  })
}
