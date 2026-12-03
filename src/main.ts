import * as core from '@actions/core'
import { readFile } from 'node:fs/promises'
import { ActionFailure } from './errors.js'
import { postReviewTrigger, type HttpDependencies } from './http.js'
import { normalizeGaiaUrl, parseEvent, resolveTrigger } from './trigger.js'

const DEFAULT_AUDIENCE = 'gaia-code-review'
const OIDC_TIMEOUT_MS = 15_000

export interface ActionRuntime {
  readonly getInput: (name: string, options?: { readonly required?: boolean }) => string
  readonly getIDToken: (audience: string) => Promise<string>
  readonly setSecret: (secret: string) => void
  readonly setOutput: (name: string, value: string) => void
  readonly info: (message: string) => void
}

export interface MainDependencies {
  readonly runtime: ActionRuntime
  readonly environment: Readonly<Record<string, string | undefined>>
  readonly readEvent: (path: string) => Promise<string>
  readonly postTrigger: typeof postReviewTrigger
  readonly http?: HttpDependencies
  readonly oidcTimeoutMs: number
}

const defaultRuntime: ActionRuntime = {
  getInput: (name, options) => core.getInput(name, options),
  getIDToken: (audience) => core.getIDToken(audience),
  setSecret: (secret) => core.setSecret(secret),
  setOutput: (name, value) => core.setOutput(name, value),
  info: (message) => core.info(message)
}

const defaultDependencies: MainDependencies = {
  runtime: defaultRuntime,
  environment: process.env,
  readEvent: (path) => readFile(path, 'utf8'),
  postTrigger: postReviewTrigger,
  oidcTimeoutMs: OIDC_TIMEOUT_MS
}

export async function run(dependencies: MainDependencies = defaultDependencies): Promise<void> {
  const apiBaseUrl = normalizeGaiaUrl(
    dependencies.runtime.getInput('gaia-url', {
      required: true
    })
  )
  const audience = dependencies.runtime.getInput('audience') || DEFAULT_AUDIENCE
  const eventPath = dependencies.environment.GITHUB_EVENT_PATH
  const eventName = dependencies.environment.GITHUB_EVENT_NAME
  if (eventPath === undefined || eventPath === '' || eventName === undefined || eventName === '') {
    throw new ActionFailure('GitHub event context is unavailable')
  }

  const event = parseEvent(await readTrustedEvent(dependencies, eventPath))
  const trigger = resolveTrigger(event, eventName, {
    pullRequestNumber: dependencies.runtime.getInput('pull-request-number'),
    eventAction: dependencies.runtime.getInput('event-action')
  })
  const token = await withTimeout(
    dependencies.runtime.getIDToken(audience),
    dependencies.oidcTimeoutMs,
    'GitHub OIDC request timed out'
  )
  if (token === '') {
    throw new ActionFailure('GitHub OIDC returned no token')
  }
  dependencies.runtime.setSecret(token)

  const result = await dependencies.postTrigger(
    `${apiBaseUrl}/code-reviews/triggers/github-actions`,
    token,
    trigger,
    dependencies.http
  )
  dependencies.runtime.setOutput('review-id', result.reviewId ?? '')
  dependencies.runtime.setOutput('check-url', result.checkUrl ?? '')
  dependencies.runtime.info(
    result.accepted
      ? `GAIA accepted code review ${result.reviewId}`
      : `GAIA did not queue a review: ${result.reason ?? 'not reviewable'}`
  )
}

async function readTrustedEvent(
  dependencies: MainDependencies,
  eventPath: string
): Promise<string> {
  try {
    return await dependencies.readEvent(eventPath)
  } catch {
    throw new ActionFailure('GitHub event payload could not be read')
  }
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMilliseconds: number,
  timeoutMessage: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new ActionFailure(timeoutMessage)), timeoutMilliseconds)
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}
