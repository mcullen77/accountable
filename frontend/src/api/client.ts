/** An error answer from the API, with a message for each field if the input was wrong. */
export class ApiError extends Error {
  readonly status: number
  readonly errors: Record<string, string>

  constructor(status: number, message: string, errors: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

const UNREACHABLE = 'Accountable is not responding. Check that it is still running, then try again.'

export async function api<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}) {
  const { method = 'GET', body, signal } = options
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, UNREACHABLE)
  }
  if (response.status === 204) return undefined as T
  const answer = await response.json().catch(() => null)
  if (!response.ok || answer === null) {
    throw new ApiError(response.status, answer?.detail ?? UNREACHABLE, answer?.errors)
  }
  return answer as T
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.')
