import { describe, expect, it, jest } from '@jest/globals'
import { createRuntimeFixture } from '../__fixtures__/runtime.js'
import { run, type MainDependencies } from '../src/main.js'
import type { GaiaReviewTriggerResponse, HttpDependencies } from '../src/http.js'

function dependencies(
  eventName: string,
  event: unknown,
  inputs: Readonly<Record<string, string>> = {},
  response: GaiaReviewTriggerResponse = {
    accepted: true,
    reviewId: 'review-42',
    checkUrl: 'https://github.com/checks/42'
  }
) {
  const runtime = createRuntimeFixture({
    'gaia-url': 'https://gaia.example.com/api/v1',
    ...inputs
  })
  const postTrigger = jest.fn(
    async (
      _url: string,
      _token: string,
      _body: Readonly<{ pullRequestNumber: number; eventAction: string }>,
      _http?: HttpDependencies
    ) => response
  )
  const value: MainDependencies = {
    runtime: runtime.runtime,
    environment: {
      GITHUB_EVENT_PATH: '/trusted/event.json',
      GITHUB_EVENT_NAME: eventName
    },
    readEvent: jest.fn(async (_path: string) => JSON.stringify(event)),
    postTrigger,
    oidcTimeoutMs: 100
  }
  return { value, runtime, postTrigger }
}

describe('run', () => {
  it('uses the default audience and publishes accepted outputs', async () => {
    const fixture = dependencies('pull_request_target', {
      action: 'opened',
      pull_request: { number: 42 }
    })

    await run(fixture.value)

    expect(fixture.runtime.getIDToken).toHaveBeenCalledWith('gaia-code-review')
    expect(fixture.runtime.setSecret).toHaveBeenCalledWith('signed-oidc-token')
    expect(fixture.postTrigger).toHaveBeenCalledWith(
      'https://gaia.example.com/api/v1/code-reviews/triggers/github-actions',
      'signed-oidc-token',
      {
        pullRequestNumber: 42,
        eventAction: 'opened'
      },
      undefined
    )
    expect(fixture.runtime.setOutput).toHaveBeenCalledWith('review-id', 'review-42')
    expect(fixture.runtime.setOutput).toHaveBeenCalledWith(
      'check-url',
      'https://github.com/checks/42'
    )
    expect(fixture.runtime.info).toHaveBeenCalledWith('GAIA accepted code review review-42')
  })

  it('uses an explicit audience and trusted manual inputs', async () => {
    const fixture = dependencies(
      'workflow_dispatch',
      {},
      {
        audience: 'custom-audience',
        'pull-request-number': '2593',
        'event-action': 'manual_rerun'
      }
    )

    await run(fixture.value)

    expect(fixture.runtime.getIDToken).toHaveBeenCalledWith('custom-audience')
    expect(fixture.postTrigger).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      {
        pullRequestNumber: 2593,
        eventAction: 'manual_rerun'
      },
      undefined
    )
  })

  it.each([
    ['https://api.example.com/v1/', 'https://api.example.com/v1'],
    ['https://example.com/team/gaia/api/v1///', 'https://example.com/team/gaia/api/v1'],
    ['https://api.example.com', 'https://api.example.com']
  ])('dispatches relative to the configured API base %s', async (base, expectedBase) => {
    const fixture = dependencies(
      'pull_request_target',
      { action: 'opened', pull_request: { number: 42 } },
      { 'gaia-url': base }
    )
    await run(fixture.value)
    expect(fixture.postTrigger.mock.calls[0]?.[0]).toBe(
      `${expectedBase}/code-reviews/triggers/github-actions`
    )
  })

  it('publishes empty outputs for an intentional skip', async () => {
    const fixture = dependencies(
      'pull_request_target',
      {
        action: 'opened',
        pull_request: { number: 42 }
      },
      {},
      {
        accepted: false,
        reason: 'draft pull request'
      }
    )
    await run(fixture.value)
    expect(fixture.runtime.setOutput).toHaveBeenCalledWith('review-id', '')
    expect(fixture.runtime.setOutput).toHaveBeenCalledWith('check-url', '')
    expect(fixture.runtime.info).toHaveBeenCalledWith(
      'GAIA did not queue a review: draft pull request'
    )
  })

  it('fails when the GitHub event context is unavailable', async () => {
    const fixture = dependencies('pull_request_target', {})
    await expect(
      run({
        ...fixture.value,
        environment: {}
      })
    ).rejects.toThrow('GitHub event context is unavailable')
  })

  it('sanitizes event-file read failures', async () => {
    const fixture = dependencies('pull_request_target', {})
    await expect(
      run({
        ...fixture.value,
        readEvent: jest.fn(async () => {
          throw new Error('C:\\secret\\event.json')
        })
      })
    ).rejects.toThrow('GitHub event payload could not be read')
  })

  it('rejects an empty OIDC token', async () => {
    const fixture = dependencies('pull_request_target', {
      action: 'opened',
      pull_request: { number: 42 }
    })
    fixture.runtime.getIDToken.mockResolvedValue('')
    await expect(run(fixture.value)).rejects.toThrow('GitHub OIDC returned no token')
    expect(fixture.postTrigger).not.toHaveBeenCalled()
  })

  it('bounds an unresponsive OIDC request', async () => {
    const fixture = dependencies('pull_request_target', {
      action: 'opened',
      pull_request: { number: 42 }
    })
    fixture.runtime.getIDToken.mockImplementation(async () => new Promise<string>(() => undefined))
    await expect(
      run({
        ...fixture.value,
        oidcTimeoutMs: 1
      })
    ).rejects.toThrow('GitHub OIDC request timed out')
    expect(fixture.postTrigger).not.toHaveBeenCalled()
  })
})
