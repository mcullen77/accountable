interface Props {
  name: string
  className?: string
  sorted: 'asc' | 'desc' | false
  onSort: (descending: boolean) => void
}

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

/** A column's heading. Pressing it sorts by the column, and pressing it again turns the order round. */
export const SortHeading = ({ name, className, sorted, onSort }: Props) => (
  <th className={className} aria-sort={sorted ? ARIA_SORT[sorted] : 'none'}>
    <button type="button" onClick={() => onSort(sorted === 'asc')}>
      {name}
    </button>
  </th>
)
