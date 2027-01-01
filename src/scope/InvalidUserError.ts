/** Malformed sub-user identity header. Callers answer 403 — never the shared root. */
export class InvalidUserError extends Error {
  constructor() { super('invalid user'); this.name = 'InvalidUserError' }
}
