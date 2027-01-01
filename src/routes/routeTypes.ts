export type Route = {
  path: string
  methods: string[]
  handle: (request: Request, root: string) => Promise<Response>
  ownRoot?: boolean
}

/** What routes need from dsh ctx (only /move and /delete use it) plus the shared base root. */
export type Deps = { agents?: any; workingDirectory?: any; base: string }
