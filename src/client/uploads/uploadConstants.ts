// Uploads. Module-level store, so they keep running when the project view is
// closed or switched. Files go up as 8 MB pieces, several at once (adaptive:
// +1 after a clean streak, halved on a failure), each piece retried with
// backoff, a stalled piece aborted by a watchdog, and the server remembers
// which pieces landed so a retry or re-drop resumes instead of restarting.
export const UPLOAD_PIECE_BYTES = 8 * 1024 * 1024
export const UPLOAD_START_PARALLELISM = 3
export const UPLOAD_MAX_PARALLELISM = 8
export const UPLOAD_MAX_TRIES = 6
export const UPLOAD_STALL_MS = 45_000 // no upload progress for this long = abort + retry the piece
export const UPLOAD_SERVER_WORK_MS = 10 * 60_000 // server-side work after the last byte (zip unpack)
