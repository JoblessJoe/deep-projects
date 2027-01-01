export class ReadOnlyError extends Error {
  constructor() { super('read-only: this is a shared project you can only read'); this.name = 'ReadOnlyError' }
}
export class NotSharedError extends Error {
  constructor() { super('no such project'); this.name = 'NotSharedError' }
}
