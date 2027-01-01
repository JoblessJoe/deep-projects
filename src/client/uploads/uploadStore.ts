import { useSyncExternalStore } from 'react'
import type { UploadBatch } from './uploadTypes.js'

// The store lives on globalThis: a plugin hot reload (any rebuild or git pull
// that touches lib/) re-runs this module, and a module-level Map would be
// replaced by an empty one while the old uploader keeps running unseen.
export const uploadStore: {
  batches: Map<string, UploadBatch>; refresh: Map<string, () => void>; listeners: Set<() => void>
  version: number; timer: ReturnType<typeof setTimeout> | null
} = ((globalThis as any).__dshpxUploads ??= { batches: new Map(), refresh: new Map(), listeners: new Set(), version: 0, timer: null })

export const uploadBatches = uploadStore.batches

export const uploadRefreshers = uploadStore.refresh // slug -> reload that project's file list

export const uploadListeners = uploadStore.listeners

export const emitUploadChange = (): void => { uploadStore.version++; uploadListeners.forEach(f => f()) }

export const emitUploadProgress = (): void => { // throttled: progress events fire many times a second
  if (uploadStore.timer) return
  uploadStore.timer = setTimeout(() => { uploadStore.timer = null; emitUploadChange() }, 150)
}

export const subscribeToUploads = (f: () => void): (() => void) => { uploadListeners.add(f); return () => { uploadListeners.delete(f) } }

export function useUploads(): UploadBatch[] {
  useSyncExternalStore(subscribeToUploads, () => uploadStore.version, () => uploadStore.version)
  return Array.from(uploadBatches.values())
}
