import { usePipeline } from '@/api/queries'
import { Page } from '@/components/Page/Page'
import { Loaded } from '@/components/States/States'
import { Board } from './Board/Board'

export function PipelinePage() {
  const query = usePipeline()
  return (
    <Page title="Pipeline">
      <Loaded query={query}>{(board) => <Board loaded={board} />}</Loaded>
      <p className="footnote">
        Drag a card to another column, or use its Move to menu. Won and Lost show deals closed in the last 90 days. All
        amounts in US dollars.
      </p>
    </Page>
  )
}
