export class ActionFailure extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ActionFailure'
  }
}

export function failureMessage(error: unknown): string {
  return error instanceof ActionFailure ? error.message : 'GAIA code-review action failed'
}
