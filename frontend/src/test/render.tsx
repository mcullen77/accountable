import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'

import { render } from '@testing-library/react'
import { vi } from 'vitest'

import { useLoadMeta } from '@/api/queries'
import { QueryProvider } from '@/api/QueryProvider'

export interface Request {
  method: string
  path: string
  body: Record<string, unknown> | null
}

/** An API answer that refuses the request. */
export class Refusal {
  constructor(
    readonly status: number,
    readonly answer: { detail: string; errors?: Record<string, string> },
  ) {}
}

/** Answer API calls from a list of paths, and record what was sent. Change the list to change later answers. */
export function fakeApi(answers: Record<string, unknown>) {
  const sent: Request[] = []
  vi.stubGlobal('fetch', async (url: string, options: RequestInit = {}) => {
    const { method = 'GET', body } = options
    const path = url.replace('/api', '')
    if (method !== 'GET') sent.push({ method, path, body: body ? JSON.parse(String(body)) : null })
    const answer = answers[path]
    if (answer instanceof Refusal) return new Response(JSON.stringify(answer.answer), { status: answer.status })
    return new Response(JSON.stringify(answer ?? {}), { status: 200 })
  })
  return sent
}

/** Like the layout, waits for the meta data before showing anything. */
function Ready({ children }: { children: ReactNode }) {
  return useLoadMeta().data ? children : null
}

export const renderApp = (children: ReactNode) =>
  render(
    <QueryProvider>
      <MemoryRouter>
        <Ready>{children}</Ready>
      </MemoryRouter>
    </QueryProvider>,
  )

/** Show a page at an address, such as "/deals/9" for the route "/deals/:id". Other addresses show "Another page". */
export const renderPage = (page: ReactNode, { route, at = route }: { route: string; at?: string }) =>
  render(
    <QueryProvider>
      <MemoryRouter initialEntries={[at]}>
        <Ready>
          <Routes>
            <Route path={route} element={page} />
            <Route path="*" element={<p>Another page</p>} />
          </Routes>
        </Ready>
      </MemoryRouter>
    </QueryProvider>,
  )
