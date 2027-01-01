import { useEffect, useState } from 'react'
import { getJson } from '../api/hostApi.js'
import type { RemoteUp } from './uploadTypes.js'

/** Polls the server's list of active uploads (every 3 s) with a per-file speed estimate. */
export function useRemoteUploads(): { remote: RemoteUp[]; speeds: Record<string, number> } {
  const [remote, setRemote] = useState<RemoteUp[]>([])
  const [speeds, setSpeeds] = useState<Record<string, number>>({})
  useEffect(() => {
    let stop = false
    const last = new Map<string, { bytes: number; at: number }>()
    const tick = async (): Promise<void> => {
      const r = await getJson('uploads').catch(() => null)
      if (stop || !r?.ok) return
      const now = Date.now()
      const sp: Record<string, number> = {}
      for (const u of r.uploads as RemoteUp[]) {
        const key = u.slug + '/' + u.name
        const bytes = Math.min(u.got * u.chunk, u.total)
        const prev = last.get(key)
        if (prev && now > prev.at) sp[key] = Math.max(0, (bytes - prev.bytes) / ((now - prev.at) / 1000))
        last.set(key, { bytes, at: now })
      }
      setRemote(r.uploads); setSpeeds(sp)
    }
    void tick()
    const id = setInterval(() => void tick(), 3000)
    return () => { stop = true; clearInterval(id) }
  }, [])
  return { remote, speeds }
}
