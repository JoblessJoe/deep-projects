export type UploadJob = { path: string; size: number; sent: number; state: 'wait' | 'up' | 'done' | 'err'; err?: string; file: File }

export type UploadBatch = {
  slug: string; jobs: UploadJob[]; more: UploadJob[]; t0: number
  running: boolean; cancel: boolean; live: Set<XMLHttpRequest>
}

export type RemoteUp = { slug: string; name: string; got: number; n: number; total: number; chunk: number }
