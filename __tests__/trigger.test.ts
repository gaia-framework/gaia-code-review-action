import { describe, expect, it } from '@jest/globals'
import { ActionFailure } from '../src/errors.js'
import { normalizeGaiaUrl, parseEvent, resolveTrigger } from '../src/trigger.js'

describe('resolveTrigger', () => {
  it('derives pull-request fields only from the trusted event', () => {
    expect(
      resolveTrigger(
        {
          action: 'ready_for_review',
          pull_request: { number: 42 }
        },
        'pull_request_target',
        {
          pullRequestNumber: '999',
          eventAction: 'manual_rerun'
        }
      )
    ).toEqual({
      pullRequestNumber: 42,
      eventAction: 'ready_for_review'
    })
  })

  it('accepts a bounded manual rerun', () => {
    expect(
      resolveTrigger({}, 'workflow_dispatch', {
        pullRequestNumber: '2593',
        eventAction: 'manual_rerun'
      })
    ).toEqual({
      pullRequestNumber: 2593,
      eventAction: 'manual_rerun'
    })
  })

  it.each(['', '0', '-1', '1.5', ' 2', '9007199254740992'])(
    'rejects invalid manual pull-request number %p',
    (pullRequestNumber) => {
      expect(() =>
        resolveTrigger({}, 'workflow_dispatch', {
          pullRequestNumber,
          eventAction: 'manual_rerun'
        })
      ).toThrow('pull-request-number must be a positive integer')
    }
  )

  it('requires the exact manual rerun action', () => {
    expect(() =>
      resolveTrigger({}, 'workflow_dispatch', {
        pullRequestNumber: '1',
        eventAction: 'synchronize'
      })
    ).toThrow('workflow_dispatch requires event-action manual_rerun')
  })

  it.each([
    [{ action: 'opened' }, 'missing pull_request'],
    [{ action: 'opened', pull_request: { number: 0 } }, 'invalid number'],
    [{ action: '', pull_request: { number: 1 } }, 'invalid action']
  ])('rejects malformed pull-request event %#', (event, message) => {
    expect(() =>
      resolveTrigger(event, 'pull_request_target', {
        pullRequestNumber: '',
        eventAction: ''
      })
    ).toThrow(message)
  })

  it('rejects unsupported workflow events', () => {
    expect(() =>
      resolveTrigger({}, 'push', {
        pullRequestNumber: '',
        eventAction: ''
      })
    ).toThrow('supports only pull_request_target and workflow_dispatch')
  })
})

describe('parseEvent', () => {
  it('parses trusted JSON without changing it', () => {
    expect(parseEvent('{"action":"opened"}')).toEqual({ action: 'opened' })
  })

  it('sanitizes malformed JSON failures', () => {
    expect(() => parseEvent('{')).toThrow(ActionFailure)
    expect(() => parseEvent('{')).toThrow('GitHub event payload is not valid JSON')
  })
})

describe('normalizeGaiaUrl', () => {
  it('normalizes trailing slashes while preserving a deployment path', () => {
    expect(normalizeGaiaUrl('https://gaia.example.com/review///')).toBe(
      'https://gaia.example.com/review'
    )
  })

  it('preserves interior and encoded slashes and removes only the final run', () => {
    const base = 'https://gaia.example.com'
    const path = '/tenant//api/%2F'
    expect(normalizeGaiaUrl(base)).toBe(base)
    expect(normalizeGaiaUrl(base + path)).toBe(base + path)
    expect(normalizeGaiaUrl(base + path + '/'.repeat(10_000))).toBe(base + path)
  })

  it.each([
    'http://gaia.example.com',
    'not-a-url',
    'https://user:password@gaia.example.com',
    'https://gaia.example.com?token=value',
    'https://gaia.example.com/v1?',
    'https://gaia.example.com/v1#',
    'https://gaia.example.com/#fragment'
  ])('rejects unsafe GAIA URL %p', (value) => {
    expect(() => normalizeGaiaUrl(value)).toThrow('gaia-url must be a valid HTTPS URL')
  })
})
