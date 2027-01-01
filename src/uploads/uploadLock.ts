// ponytail: in-process lock only; fine for one dsh server per projects root.
const partLocks = new Map<string, Promise<unknown>>()

/** Run `fn` after every earlier call with the same key has finished. */
export function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (partLocks.get(key) ?? Promise.resolve()).then(fn)
  const tail = run.then(() => undefined, () => undefined)
  partLocks.set(key, tail)
  void tail.then(() => { if (partLocks.get(key) === tail) partLocks.delete(key) })
  return run
}
