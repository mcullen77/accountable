import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'

import { useList } from '@/api/queries'
import { META, organization } from '@/test/data'
import { fakeApi, Refusal, renderApp } from '@/test/render'
import { Loaded } from './States'

const FAILURE = new Refusal(500, { detail: 'The database is locked' })

let answers: Record<string, unknown>
beforeEach(() => {
  answers = { '/meta': META, '/organizations': [organization(1, 'Northwind')] }
  fakeApi(answers)
})

function Names() {
  const query = useList('organizations')
  return (
    <>
      <button onClick={() => void query.refetch()}>Refresh</button>
      <p>{query.isRefetchError ? 'The refresh failed' : ''}</p>
      <Loaded query={query}>{(found) => <p>{found.map(({ name }) => name)}</p>}</Loaded>
    </>
  )
}

test('shows that it is loading, then the data', async () => {
  renderApp(<Names />)
  expect(await screen.findByRole('status')).toHaveTextContent('Loading')
  expect(await screen.findByText('Northwind')).toBeVisible()
  expect(screen.queryByRole('status')).toBeNull()
})

test('says what went wrong, and "Try again" loads it', async () => {
  answers['/organizations'] = FAILURE
  renderApp(<Names />)
  expect(await screen.findByRole('alert')).toHaveTextContent('This page could not be loadedThe database is locked')
  answers['/organizations'] = [organization(1, 'Contoso')]
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('Contoso')).toBeVisible()
})

test('keeps the data on screen if a refresh fails', async () => {
  renderApp(<Names />)
  await screen.findByText('Northwind')
  answers['/organizations'] = FAILURE
  await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))
  await waitFor(() => expect(screen.getByText('The refresh failed')).toBeVisible())
  expect(screen.getByText('Northwind')).toBeVisible()
  expect(screen.queryByRole('alert')).toBeNull()
})
