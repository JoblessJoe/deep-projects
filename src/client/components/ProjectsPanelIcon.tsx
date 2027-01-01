import type { ReactNode } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { IconGoalOutlineRegular as ProjectIcon } from '@deepseek-ai/dsh-client-ui-primitives'

export function ProjectsPanelIcon({ size }: PropsRuntime<'sidebar.panellist'>): ReactNode {
  return <ProjectIcon size={size} className="dshpx-nav-icon" />
}
