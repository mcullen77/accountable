import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import { makeQueryClient, metaQuery } from '../api/queries'

export interface Request {
  method: string
  path: string
  body: Record<string, unknown> | null
}

/** Answer API calls from a list of paths, and record what was sent. */
export function fakeApi(answers: Record<string, unknown>) {
  const sent: Request[] = []
  vi.stubGlobal('fetch', async (url: string, options: RequestInit = {}) => {
    const { method = 'GET', body } = options
    const path = url.replace('/api', '')
    if (method !== 'GET') sent.push({ method, path, body: body ? JSON.parse(String(body)) : null })
    const answer = answers[path]
    return new Response(JSON.stringify(answer ?? {}), { status: 200 })
  })
  return sent
}

/** Like the layout, waits for the meta data before showing anything. */
function Ready({ children }: { children: ReactNode }) {
  return useQuery(metaQuery).data ? children : null
}

export const renderApp = (children: ReactNode) =>
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter>
        <Ready>{children}</Ready>
      </MemoryRouter>
    </QueryClientProvider>,
  )
