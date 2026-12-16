import { ActionFailure } from './errors.js'

export interface TriggerInputs {
  readonly pullRequestNumber: string
  readonly eventAction: string
}

export interface ResolvedTrigger {
  readonly pullRequestNumber: number
  readonly eventAction: string
}

export function parseEvent(rawEvent: string): unknown {
  try {
    return JSON.parse(rawEvent) as unknown
  } catch {
    throw new ActionFailure('GitHub event payload is not valid JSON')
  }
}

export function resolveTrigger(
  event: unknown,
  eventName: string,
  inputs: TriggerInputs
): ResolvedTrigger {
  if (eventName === 'pull_request_target') {
    const record = requireRecord(event, 'GitHub pull-request event is invalid')
    const pullRequest = requireRecord(
      record.pull_request,
      'GitHub pull-request event is missing pull_request'
    )
    return Object.freeze({
      pullRequestNumber: requirePositiveInteger(
        pullRequest.number,
        'GitHub pull-request event has an invalid number'
      ),
      eventAction: requireNonEmptyString(
        record.action,
        'GitHub pull-request event has an invalid action'
      )
    })
  }

  if (eventName === 'workflow_dispatch') {
    if (inputs.eventAction !== 'manual_rerun') {
      throw new ActionFailure('workflow_dispatch requires event-action manual_rerun')
    }
    return Object.freeze({
      pullRequestNumber: parsePositiveInteger(inputs.pullRequestNumber),
      eventAction: inputs.eventAction
    })
  }

  throw new ActionFailure(
    'GAIA code review supports only pull_request_target and workflow_dispatch'
  )
}

export function normalizeGaiaUrl(rawUrl: string): string {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new ActionFailure('gaia-url must be a valid HTTPS URL')
  }
  if (
    parsed.protocol !== 'https:' ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    parsed.href.includes('?') ||
    parsed.href.includes('#')
  ) {
    throw new ActionFailure('gaia-url must be a valid HTTPS URL')
  }
  const href = parsed.href
  let end = href.length
  while (href[end - 1] === '/') end--
  return href.slice(0, end)
}

function parsePositiveInteger(rawValue: string): number {
  if (!/^[1-9]\d*$/.test(rawValue)) {
    throw new ActionFailure('pull-request-number must be a positive integer')
  }
  const value = Number(rawValue)
  if (!Number.isSafeInteger(value)) {
    throw new ActionFailure('pull-request-number must be a positive integer')
  }
  return value
}

function requirePositiveInteger(value: unknown, message: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 1) {
    throw new ActionFailure(message)
  }
  return value as number
}

function requireNonEmptyString(value: unknown, message: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ActionFailure(message)
  }
  return value
}

function requireRecord(value: unknown, message: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ActionFailure(message)
  }
  return value as Record<string, unknown>
}
