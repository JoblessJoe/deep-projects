/** Serializes every mutating core operation on one root, so concurrent
 *  agent/tool calls can't lose writes or race slug choice (read-modify-write
 *  on .projects.json and AGENTS.local.md is otherwise unprotected). */
const rootLocks = new Map<string, Promise<unknown>>()
export async function withRootLock<T>(root: string, action: () => Promise<T>): Promise<T> {
  const prev = rootLocks.get(root) ?? Promise.resolve()
  const run = prev.then(action, action)
  const tail = run.then(() => undefined, () => undefined)
  rootLocks.set(root, tail)
  void tail.then(() => { if (rootLocks.get(root) === tail) rootLocks.delete(root) })
  return run
}
