import { Link } from 'react-router'

import type { Activity, RecordKind } from '@/api/types'

interface Props {
  kind: RecordKind
  id: number | null
  name: string | null
  /** Shown when there is no record */
  none?: string
  className?: string
}

export function RecordLink({ kind, id, name, none = 'None', className = '' }: Props) {
  if (id === null) return <span className="soft">{none}</span>
  return (
    <Link className={`link ${className}`} to={`/${kind}/${id}`}>
      {name}
    </Link>
  )
}

export const OrganizationLink = ({
  record,
}: {
  record: { organization_id: number | null; organization_name: string | null }
}) => (
  <RecordLink kind="organizations" id={record.organization_id} name={record.organization_name} none="No organization" />
)

/** The contact or deal an activity belongs to. */
export const OwnerLink = ({ activity }: { activity: Activity }) =>
  activity.deal_id !== null ? (
    <RecordLink kind="deals" id={activity.deal_id} name={activity.deal_name} className="record-link" />
  ) : (
    <RecordLink kind="contacts" id={activity.contact_id} name={activity.contact_name} className="record-link" />
  )
