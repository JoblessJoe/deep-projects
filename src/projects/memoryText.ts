/** User text must not carry the goal-block markers (they'd corrupt parseMemory). */
export const stripMarkers = (t: string) => t.replaceAll('<!-- dsh-projects:goal -->', '').replaceAll('<!-- /dsh-projects:goal -->', '')
