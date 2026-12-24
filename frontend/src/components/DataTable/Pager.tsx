import { Button } from '@/components/Button/Button'
import styles from './Pager.module.css'

interface PageOfRows {
  pageIndex: number
  pageSize: number
}

interface Props {
  /** How many rows there are on all the pages */
  found: number
  page: PageOfRows
  sizes: number[]
  onChange: (page: PageOfRows) => void
}

/** Which rows are showing, and the buttons for the others. */
export function Pager({ found, page: { pageIndex, pageSize }, sizes, onChange }: Props) {
  const first = pageIndex * pageSize
  const last = Math.min(found, first + pageSize)
  return (
    <div className={styles.pager}>
      <label>
        Rows per page{' '}
        <select value={pageSize} onChange={(event) => onChange({ pageIndex: 0, pageSize: Number(event.target.value) })}>
          {sizes.map((size) => (
            <option key={size}>{size}</option>
          ))}
        </select>
      </label>
      <span role="status">
        {first + 1}-{last} of {found.toLocaleString('en-US')}
      </span>
      <Button disabled={first === 0} onClick={() => onChange({ pageIndex: pageIndex - 1, pageSize })}>
        Previous
      </Button>
      <Button disabled={last === found} onClick={() => onChange({ pageIndex: pageIndex + 1, pageSize })}>
        Next
      </Button>
    </div>
  )
}
