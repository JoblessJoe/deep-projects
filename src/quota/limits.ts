// Per-root quotas and upload caps (multi-user segment 2). Limits come from env, read at call
// time; 0 = unlimited (default), so unscoped installs behave as before.
import { userRoot } from '../scope/index.js'

const num = (k: string, d: number) => { const n = Number(process.env[k]); return Number.isFinite(n) && n >= 0 && process.env[k] ? n : d }
export const limits = () => ({
  bytes: num('DSH_PROJECTS_QUOTA_BYTES', 0),
  projects: num('DSH_PROJECTS_MAX_PROJECTS', 0),
  fileBytes: num('DSH_PROJECTS_MAX_FILE_BYTES', 0),
  // default cap only when per-user scoping is on, so single-user installs behave as before
  pieceBytes: num('DSH_PROJECTS_MAX_PIECE_BYTES', userRoot() !== '' ? 16 * 1024 * 1024 : 0),
})
