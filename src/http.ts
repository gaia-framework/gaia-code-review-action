import { ActionFailure } from './errors.js'

const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504])
const MAX_RESPONSE_BYTES = 64 * 1024

export interface GaiaReviewTriggerResponse {
  readonly accepted: boolean
  readonly reviewId?: string
  readonly checkUrl?: string
  readonly reason?: string
}

export interface HttpDependencies {
  readonly fetch: typeof globalThis.fetch
  readonly delay: (milliseconds: number) => Promise<void>
  readonly requestTimeoutMs: number
  readonly attempts: number
}

const defaultDependencies: HttpDependencies = {
  fetch: globalThis.fetch,
  delay: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  requestTimeoutMs: 30_000,
  attempts: 3
}

export async function postReviewTrigger(
  url: string,
  token: string,
  body: Readonly<{ pullRequestNumber: number; eventAction: string }>,
  dependencies: HttpDependencies = defaultDependencies
): Promise<GaiaReviewTriggerResponse> {
  for (let attempt = 0; attempt < dependencies.attempts; attempt += 1) {
    let response: Response
    try {
      response = await dependencies.fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'gaia-code-review-action'
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(dependencies.requestTimeoutMs)
      })
    } catch {
      if (attempt === dependencies.attempts - 1) {
        throw new ActionFailure('GAIA code-review trigger request failed')
      }
      await dependencies.delay(backoffMilliseconds(attempt))
      continue
    }

    if (response.ok) {
      return parseTriggerResponse(await readBoundedBody(response))
    }

    if (!TRANSIENT_STATUSES.has(response.status) || attempt === dependencies.attempts - 1) {
      throw new ActionFailure(`GAIA code-review trigger failed with status ${response.status}`)
    }
    await dependencies.delay(backoffMilliseconds(attempt))
  }

  throw new ActionFailure('GAIA code-review trigger exhausted retries')
}

async function readBoundedBody(response: Response): Promise<string> {
  const declaredLength = Number(response.headers.get('content-length'))
  if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
    throw new ActionFailure('GAIA code-review trigger returned an invalid response')
  }
  const body = await response.text()
  if (Buffer.byteLength(body, 'utf8') > MAX_RESPONSE_BYTES) {
    throw new ActionFailure('GAIA code-review trigger returned an invalid response')
  }
  return body
}

function parseTriggerResponse(rawBody: string): GaiaReviewTriggerResponse {
  let value: unknown
  try {
    value = JSON.parse(rawBody) as unknown
  } catch {
    throw new ActionFailure('GAIA code-review trigger returned invalid JSON')
  }
  if (!isRecord(value) || typeof value.accepted !== 'boolean') {
    throw new ActionFailure('GAIA code-review trigger returned an invalid response')
  }

  const reviewId = optionalBoundedString(value.reviewId, 'reviewId', 128)
  const checkUrl = optionalHttpsUrl(value.checkUrl)
  const reason = optionalBoundedString(value.reason, 'reason', 256)
  if (value.accepted && reviewId === undefined) {
    throw new ActionFailure('GAIA code-review trigger returned an invalid response')
  }

  return Object.freeze({
    accepted: value.accepted,
    ...(reviewId === undefined ? {} : { reviewId }),
    ...(checkUrl === undefined ? {} : { checkUrl }),
    ...(reason === undefined ? {} : { reason })
  })
}

function optionalHttpsUrl(value: unknown): string | undefined {
  const text = optionalBoundedString(value, 'checkUrl', 2048)
  if (text === undefined) return undefined
  try {
    if (new URL(text).protocol !== 'https:') {
      throw new Error('not HTTPS')
    }
  } catch {
    throw new ActionFailure('GAIA code-review trigger returned an invalid checkUrl')
  }
  return text
}

function optionalBoundedString(
  value: unknown,
  fieldName: string,
  maximumLength: number
): string | undefined {
  if (value === undefined || value === null) return undefined
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > maximumLength ||
    /[\r\n]/.test(value)
  ) {
    throw new ActionFailure(`GAIA code-review trigger returned an invalid ${fieldName}`)
  }
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function backoffMilliseconds(attempt: number): number {
  return 500 * 2 ** attempt
}
