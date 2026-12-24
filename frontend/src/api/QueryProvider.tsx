import { type ReactNode, useState } from 'react'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { ApiError, HTTP } from './client'

/** The API has answered, so asking again would only get the same answer. */
const isAnswer = (error: Error) => error instanceof ApiError && error.status >= HTTP.BAD_REQUEST

const makeClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // The API is on this computer, so it works with no internet connection
        networkMode: 'always',
        retry: (failures, error) => failures < 1 && !isAnswer(error),
      },
      mutations: { networkMode: 'always' },
    },
  })

/** Keeps the API's answers for every screen inside it. */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
