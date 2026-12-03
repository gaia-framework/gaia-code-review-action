import { describe, expect, it, jest } from '@jest/globals'
import { postReviewTrigger, type HttpDependencies } from '../src/http.js'

function dependencies(
  responses: Array<Response | Error>,
  attempts = 3
): {
  readonly value: HttpDependencies
  readonly fetchMock: ReturnType<typeof jest.fn<typeof fetch>>
  readonly delayMock: ReturnType<typeof jest.fn<(milliseconds: number) => Promise<void>>>
} {
  const queue = [...responses]
  const fetchMock = jest.fn<typeof fetch>(async () => {
    const next = queue.shift()
    if (next instanceof Error) throw next
    if (next === undefined) throw new Error('No response queued')
    return next
  })
  const delayMock = jest.fn(async (_milliseconds: number) => undefined)
  return {
    value: {
      fetch: fetchMock,
      delay: delayMock,
      requestTimeoutMs: 100,
      attempts
    },
    fetchMock,
    delayMock
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  })
}

describe('postReviewTrigger', () => {
  it('posts the trusted trigger and validates an accepted response', async () => {
    const fixture = dependencies([
      jsonResponse({
        accepted: true,
        reviewId: 'review-1',
        checkUrl: 'https://github.com/checks/1'
      })
    ])

    await expect(
      postReviewTrigger(
        'https://gaia.example.com/api/v1/code-reviews/triggers/github-actions',
        'secret-token',
        { pullRequestNumber: 42, eventAction: 'ready_for_review' },
        fixture.value
      )
    ).resolves.toEqual({
      accepted: true,
      reviewId: 'review-1',
      checkUrl: 'https://github.com/checks/1'
    })

    expect(fixture.fetchMock).toHaveBeenCalledWith(
      'https://gaia.example.com/api/v1/code-reviews/triggers/github-actions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer secret-token'
        }),
        body: JSON.stringify({
          pullRequestNumber: 42,
          eventAction: 'ready_for_review'
        })
      })
    )
  })

  it('accepts a validated non-queued response', async () => {
    const fixture = dependencies([
      jsonResponse({
        accepted: false,
        reason: 'not reviewable'
      })
    ])
    await expect(
      postReviewTrigger(
        'https://gaia.example.com/trigger',
        'token',
        {
          pullRequestNumber: 1,
          eventAction: 'opened'
        },
        fixture.value
      )
    ).resolves.toEqual({
      accepted: false,
      reason: 'not reviewable'
    })
  })

  it('retries transient responses with bounded exponential backoff', async () => {
    const fixture = dependencies([
      jsonResponse({}, 429),
      jsonResponse({}, 503),
      jsonResponse({ accepted: true, reviewId: 'review-2' })
    ])

    await postReviewTrigger(
      'https://gaia.example.com/trigger',
      'token',
      { pullRequestNumber: 1, eventAction: 'opened' },
      fixture.value
    )

    expect(fixture.fetchMock).toHaveBeenCalledTimes(3)
    expect(fixture.delayMock).toHaveBeenNthCalledWith(1, 500)
    expect(fixture.delayMock).toHaveBeenNthCalledWith(2, 1000)
  })

  it('retries sanitized transport failures without leaking their message', async () => {
    const fixture = dependencies(
      [new Error('secret transport detail'), new Error('secret transport detail')],
      2
    )
    await expect(
      postReviewTrigger(
        'https://gaia.example.com/trigger',
        'token',
        { pullRequestNumber: 1, eventAction: 'opened' },
        fixture.value
      )
    ).rejects.toThrow('GAIA code-review trigger request failed')
  })

  it('does not retry permanent HTTP failures', async () => {
    const fixture = dependencies([jsonResponse({}, 401)])
    await expect(
      postReviewTrigger(
        'https://gaia.example.com/trigger',
        'token',
        { pullRequestNumber: 1, eventAction: 'opened' },
        fixture.value
      )
    ).rejects.toThrow('failed with status 401')
    expect(fixture.fetchMock).toHaveBeenCalledTimes(1)
    expect(fixture.delayMock).not.toHaveBeenCalled()
  })

  it.each([
    ['not json', 'returned invalid JSON'],
    [JSON.stringify({ accepted: true }), 'returned an invalid response'],
    [JSON.stringify({ accepted: 'yes' }), 'returned an invalid response'],
    [
      JSON.stringify({
        accepted: true,
        reviewId: 'review-1',
        checkUrl: 'http://github.com/checks/1'
      }),
      'returned an invalid checkUrl'
    ],
    [
      JSON.stringify({
        accepted: false,
        reason: 'line one\nline two'
      }),
      'returned an invalid reason'
    ]
  ])('rejects malformed successful response %#', async (body, message) => {
    const fixture = dependencies([new Response(body, { status: 200 })])
    await expect(
      postReviewTrigger(
        'https://gaia.example.com/trigger',
        'token',
        { pullRequestNumber: 1, eventAction: 'opened' },
        fixture.value
      )
    ).rejects.toThrow(message)
  })

  it('rejects an oversized declared response before parsing', async () => {
    const fixture = dependencies([
      new Response('{}', {
        status: 200,
        headers: { 'content-length': String(65 * 1024) }
      })
    ])
    await expect(
      postReviewTrigger(
        'https://gaia.example.com/trigger',
        'token',
        { pullRequestNumber: 1, eventAction: 'opened' },
        fixture.value
      )
    ).rejects.toThrow('returned an invalid response')
  })
})
