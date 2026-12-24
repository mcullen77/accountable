export const HTTP = { NO_CONTENT: 204, BAD_REQUEST: 400, NOT_FOUND: 404, INVALID: 422 } as const

/** An error answer from the API, with a message for each field if the input was wrong. */
export class ApiError extends Error {
  readonly status: number
  readonly errors: Record<string, string>

  constructor(status: number, answer: Refusal) {
    super(answer.detail)
    this.status = status
    this.errors = answer.errors ?? {}
  }
}

interface Refusal {
  detail: string
  errors?: Record<string, string>
}

interface Options {
  method?: string
  body?: unknown
  signal?: AbortSignal
}

const NO_ANSWER = 0
const UNREACHABLE: Refusal = {
  detail: 'Accountable is not responding. Check that it is still running, then try again.',
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const response = await send(path, options)
  if (response.status === HTTP.NO_CONTENT) return undefined as T
  const answer = await response.json().catch(() => null)
  if (!response.ok || answer === null) {
    throw new ApiError(response.status, { ...answer, detail: answer?.detail ?? UNREACHABLE.detail })
  }
  return answer
}

async function send(path: string, { method = 'GET', body, signal }: Options) {
  const content =
    body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  try {
    return await fetch(`/api${path}`, { method, signal, ...content })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(NO_ANSWER, UNREACHABLE)
  }
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.')
