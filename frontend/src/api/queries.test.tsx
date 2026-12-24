import { useState } from 'react'

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'

import type { RecordKind } from '@/api/types'
import { board, deal, META } from '@/test/data'
import { fakeApi, renderApp } from '@/test/render'
import { useDeleteImpact, useFetchPipeline } from './queries'

test('the board is fetched only when it is asked for', async () => {
  const answers: Record<string, unknown> = { '/meta': META, '/pipeline': board([]) }
  fakeApi(answers)
  function TopDeal() {
    const fetchPipeline = useFetchPipeline()
    const [name, setName] = useState('Not asked')
    const ask = async () => setName((await fetchPipeline()).columns[0].deals[0].name)
    return <button onClick={() => void ask()}>{name}</button>
  }
  renderApp(<TopDeal />)
  const button = await screen.findByRole('button', { name: 'Not asked' })
  answers['/pipeline'] = board([deal(1, { name: 'Renewal' })])
  await userEvent.click(button)
  expect(await screen.findByRole('button', { name: 'Renewal' })).toBeVisible()
})

test('what a delete affects is counted again each time', async () => {
  const kind: RecordKind = 'organizations'
  const path = `/${kind}/1/delete-impact`
  const answers: Record<string, unknown> = { '/meta': META, [path]: { contacts: 4, deals: 3 } }
  fakeApi(answers)
  const Impact = () => <p>{useDeleteImpact(kind, 1).data?.contacts ?? 'Counting'}</p>
  function Asking() {
    const [asking, setAsking] = useState(true)
    return (
      <>
        <button onClick={() => setAsking(!asking)}>Ask</button>
        {asking && <Impact />}
      </>
    )
  }
  renderApp(<Asking />)
  expect(await screen.findByText('4')).toBeVisible()
  answers[path] = { contacts: 5, deals: 3 }
  await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
  await userEvent.click(screen.getByRole('button', { name: 'Ask' }))
  // Never the old count, even for a moment
  expect(screen.queryByText('4')).toBeNull()
  expect(await screen.findByText('5')).toBeVisible()
})
