import { useEffect, useMemo, useState, useCallback } from 'react'
import { getJson } from '../api/hostApi.js'
import { useOnProjectsChanged } from '../state/projectsChanged.js'
import type { ProjectRow } from '../types.js'

/** Live, unarchived projects that have a folder. */
export function useLiveProjects(): ProjectRow[] {
  const [rows, setRows] = useState<ProjectRow[]>([])
  const load = useCallback(() => {
    getJson('list').then((r) => { setRows(r?.ok ? (r.projects ?? []) : []) }).catch(() => { setRows([]) })
  }, [])
  useEffect(load, [load])
  useOnProjectsChanged(load)
  return useMemo(() => rows.filter(r => r.path && !r.archived)
    .sort((a, b) => Number(!!b.starred) - Number(!!a.starred) || a.name.localeCompare(b.name)), [rows])
}
