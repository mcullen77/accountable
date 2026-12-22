import { ArrowRight, type LucideIcon, Mail, NotebookText, Phone } from 'lucide-react'
import type { Activity } from '../api/types'
import { STAGE_NAMES } from '../lib/rules'

type Kind = Activity['kind']

export const KIND_NAMES: Record<Kind, string> = { note: 'Note', call: 'Call', email: 'Email', stage_change: 'Stage change' }
export const ACTIVITY_ICONS: Record<Kind, LucideIcon> = {
  note: NotebookText,
  call: Phone,
  email: Mail,
  stage_change: ArrowRight,
}

export const describe = (activity: Activity) =>
  activity.from_stage && activity.to_stage
    ? `Moved from ${STAGE_NAMES[activity.from_stage]} to ${STAGE_NAMES[activity.to_stage]}`
    : (activity.description ?? '')
