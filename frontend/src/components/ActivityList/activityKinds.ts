import type { Activity, LoggedKind } from '@/api/types'
import { STAGE_NAMES } from '@/lib/rules'
import { ArrowRight, type Icon, Mail, NoteIcon, Phone } from '@/components/icons'

type Kind = Activity['kind']

export const KIND_NAMES: Record<Kind, string> = {
  note: 'Note',
  call: 'Call',
  email: 'Email',
  stage_change: 'Stage change',
}
export const ACTIVITY_ICONS: Record<Kind, Icon> = {
  note: NoteIcon,
  call: Phone,
  email: Mail,
  stage_change: ArrowRight,
}

export const LOGGED_KINDS = (['note', 'call', 'email'] satisfies LoggedKind[]).map((value) => ({
  value,
  name: KIND_NAMES[value],
  icon: ACTIVITY_ICONS[value],
}))

export const describe = (activity: Activity) =>
  activity.from_stage && activity.to_stage
    ? `Moved from ${STAGE_NAMES[activity.from_stage]} to ${STAGE_NAMES[activity.to_stage]}`
    : (activity.description ?? '')
