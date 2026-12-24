import { beforeEach, describe, expect, test, vi } from 'vitest'

import { api, ApiError, messageOf } from './client'

const NOT_RESPONDING = 'Accountable is not responding. Check that it is still running, then try again.'

const fetchMock = vi.fn<typeof fetch>()
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

const answerWith = (body: string | null, status: number) => fetchMock.mockResolvedValue(new Response(body, { status }))

describe('what is sent', () => {
  beforeEach(() => void answerWith('{"id":1}', 200))

  test('a read has no body, and its answer is returned', async () => {
    expect(await api('/deals/1')).toEqual({ id: 1 })
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/deals/1', { method: 'GET', signal: undefined })
  })

  test('a change is sent as JSON', async () => {
    await api('/deals', { method: 'POST', body: { name: 'Renewal' } })
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/deals', {
      method: 'POST',
      signal: undefined,
      headers: { 'Content-Type': 'application/json' },
      body: '{"name":"Renewal"}',
    })
  })
})

test('an answer with no content is nothing', async () => {
  answerWith(null, 204)
  expect(await api('/deals/1', { method: 'DELETE' })).toBeUndefined()
})

describe('errors', () => {
  test.each([
    {
      name: 'a refusal has its message and fields',
      body: '{"detail":"Check the form","errors":{"name":"Enter a name"}}',
      status: 422,
      expected: { message: 'Check the form', errors: { name: 'Enter a name' } },
    },
    {
      name: 'a refusal with no fields has none',
      body: '{"detail":"No such deal"}',
      status: 404,
      expected: { message: 'No such deal', errors: {} },
    },
    {
      name: 'an error page from the proxy is not responding',
      body: '<h1>Bad gateway</h1>',
      status: 502,
      expected: { message: NOT_RESPONDING, errors: {} },
    },
    {
      name: 'a good answer that is not JSON is not responding',
      body: '<html></html>',
      status: 200,
      expected: { message: NOT_RESPONDING, errors: {} },
    },
  ])('$name', async ({ body, status, expected }) => {
    answerWith(body, status)
    const error = await api('/deals/1').catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status, ...expected })
  })

  test('no answer at all is not responding', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const error = await api('/deals').catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 0, message: NOT_RESPONDING })
  })

  test('a cancelled request is not reported as a failure of the API', async () => {
    const cancelled = new DOMException('Cancelled', 'AbortError')
    fetchMock.mockRejectedValue(cancelled)
    await expect(api('/deals', { signal: AbortSignal.abort() })).rejects.toBe(cancelled)
  })
})

test.each([
  [new Error('No such deal'), 'No such deal'],
  ['not an error', 'Something went wrong.'],
])('the message of %s', (error, message) => {
  expect(messageOf(error)).toBe(message)
})
