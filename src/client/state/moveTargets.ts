import type { ProjectRow } from '../types.js'

export let moveTargets: ProjectRow[] = []

export function setMoveTargets(rows: ProjectRow[]): void { moveTargets = rows }
