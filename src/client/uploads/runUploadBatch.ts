import { BatchUploader } from './BatchUploader.js'
import type { UploadBatch } from './uploadTypes.js'

/** One pass over every 'wait' job of the batch. Never throws; failures land on the job. */
export function runUploadBatch(batch: UploadBatch): Promise<void> {
  return new BatchUploader(batch).run()
}
