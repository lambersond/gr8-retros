/** The caller isn't allowed to do this. Route handlers answer it with a 403. */
export class ForbiddenError extends Error {
  constructor(message = 'You do not have access to this board') {
    super(message)
    this.name = 'ForbiddenError'
  }
}
