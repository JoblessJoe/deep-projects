import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { ProjectsPanel } from './ProjectsPanel.js'
import { selectProject } from '../state/selection.js'

/** Main panel behind a fallback pinned-project row: the Projects page, opened on that project. */
export function PinnedProjectPanel({ slug }: { slug: string }): ReactNode {
  useEffect(() => { selectProject(slug) }, [slug])
  return <ProjectsPanel />
}
