// What each form accepts. The backend checks the same rules with the same messages: see backend/models.py.
import { z } from 'zod'

import type { Activity, Deal } from '@/api/types'
import { CENTS_PER_DOLLAR, dateOf, minuteOf } from './format'
import { isOpen, STAGE_IDS, STATUS_IDS } from './rules'

/** The longest text each field takes, in characters. The API uses the same: see backend/fields.py */
const LENGTH = {
  name: 200,
  email: 254,
  website: 500,
  industry: 100,
  phone: 50,
  jobTitle: 200,
  lostReason: 500,
  longText: 5000,
}
const MAX_DOLLARS = 1_000_000_000
const MAX_PROBABILITY = 100

const tooLong = (maximum: number) => `Use ${maximum.toLocaleString('en-US')} characters or fewer`

const optional = (maximum: number) =>
  z
    .string()
    .trim()
    .max(maximum, tooLong(maximum))
    .transform((text) => text || null)

const name = z.string().trim().min(1, 'Enter a name').max(LENGTH.name, tooLong(LENGTH.name))

const EMAIL = z.email()
const WEBSITE =
  /^https?:\/\/([\p{L}\p{N}]([\p{L}\p{N}_-]*[\p{L}\p{N}])?\.)+\p{L}[\p{L}\p{N}_-]*[\p{L}\p{N}](:\d{1,5})?([/?#]\S*)?$/iu
const OTHER_SCHEME = /^(?!https?:\/\/)([a-z][a-z0-9+-]*:(?!\d)|[a-z][a-z0-9+.-]*:\/\/)/i

function isWebsite(text: string) {
  return !OTHER_SCHEME.test(text) && WEBSITE.test(/^https?:\/\//i.test(text) ? text : `https://${text}`)
}

const isDate = (text: string) => z.iso.date().safeParse(text).success

const dollars = z
  .string()
  .transform((text) => text.replace(/[$,\s]/g, ''))
  .superRefine((text, context) => {
    const problem = (message: string) => context.addIssue({ code: 'custom', message })
    if (!text) problem('Enter a value')
    else if (!/^\d+(\.\d+)?$/.test(text)) problem('Enter a value of 0 or more')
    else if (!/^\d+(\.0+)?$/.test(text)) problem('Enter a whole number of dollars')
    else if (Number(text) > MAX_DOLLARS) problem('Enter a value of $1 billion or less')
  })
  .transform((text) => Number(text) * CENTS_PER_DOLLAR)

const probability = z
  .string()
  .trim()
  .refine((text) => /^\d{1,3}$/.test(text) && Number(text) <= MAX_PROBABILITY, 'Enter a probability from 0 to 100')
  .transform(Number)

export const organizationSchema = z.object({
  name,
  website: optional(LENGTH.website).refine(
    (text) => text === null || isWebsite(text),
    'Enter a valid website, like example.com',
  ),
  industry: optional(LENGTH.industry),
  notes: optional(LENGTH.longText),
})

export const contactSchema = z.object({
  name,
  email: optional(LENGTH.email).refine(
    (text) => text === null || EMAIL.safeParse(text).success,
    'Enter a valid email, like sam@example.com',
  ),
  phone: optional(LENGTH.phone),
  job_title: optional(LENGTH.jobTitle),
  organization_id: z.number().nullable(),
  status: z.enum(STATUS_IDS),
})

export const dealSchema = z.object({
  name,
  organization_id: z
    .number()
    .nullable()
    .refine((id) => id !== null, 'Choose an organization')
    .transform((id) => id as number),
  main_contact_id: z.number().nullable(),
  stage: z.enum(STAGE_IDS),
  value_cents: dollars,
  probability,
  close_date: z
    .string()
    .min(1, 'Choose a close date')
    .refine((text) => !text || isDate(text), 'Enter a valid date'),
  lost_reason: optional(LENGTH.lostReason),
})

/** The deal form's checks, with the close date's rule for its stage. A saved date is left alone unless the deal closes now. */
export const dealSchemaFor = (today: string, saved?: Pick<Deal, 'stage' | 'close_date'>) => {
  type Values = z.output<typeof dealSchema>
  const isSaved = ({ stage, close_date }: Values) =>
    close_date === saved?.close_date && (stage === saved.stage || isOpen(stage))
  // Checked even while other fields are wrong, so every message shows at once
  const options = (error: string) => ({ path: ['close_date'], error, when: () => true })
  return dealSchema
    .refine(
      (deal) => !deal.close_date || !isOpen(deal.stage) || isSaved(deal) || deal.close_date >= today,
      options('Choose today or later while the deal is open'),
    )
    .refine(
      (deal) => !deal.close_date || isOpen(deal.stage) || isSaved(deal) || deal.close_date <= today,
      options('Choose today or earlier for a deal that is won or lost'),
    )
}

const kind = z.enum(['note', 'call', 'email'])
const description = z.string().trim().min(1, 'Enter a description').max(LENGTH.longText, tooLong(LENGTH.longText))

export const activitySchema = z.object({
  kind,
  description,
  occurred_at: z
    .string()
    .min(1, 'Choose a date and time')
    .refine((text) => !text || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text), 'Enter a valid date and time'),
  follow_up_date: z
    .string()
    .refine((text) => !text || isDate(text), 'Enter a valid date')
    .transform((text) => text || null),
  done: z.boolean(),
})

const LATER = 'Choose today or later'

/** The activity form's checks, with its dates against today. Saved dates are left alone. The backend checks the time of day. */
export const activitySchemaFor = (today: string, saved?: Pick<Activity, 'occurred_at' | 'follow_up_date'> | null) =>
  activitySchema.extend({
    occurred_at: activitySchema.shape.occurred_at.refine(
      (time) => (saved && time === minuteOf(saved.occurred_at)) || dateOf(time) <= today,
      'Choose now or earlier. For something still to do, add a follow-up date',
    ),
    follow_up_date: activitySchema.shape.follow_up_date.refine(
      (date) => !date || date === saved?.follow_up_date || date >= today,
      LATER,
    ),
  })

/** A follow-up added from the dashboard: an activity that must have a follow-up date. */
export const followUpSchema = z.object({
  about: z.enum(['deal', 'contact']),
  record_id: z
    .number()
    .nullable()
    .refine((id) => id !== null, 'Choose a deal or contact')
    .transform((id) => id as number),
  kind,
  description,
  follow_up_date: z
    .string()
    .min(1, 'Choose a follow-up date')
    .refine((text) => !text || isDate(text), 'Enter a valid date'),
})

export const followUpSchemaFor = (today: string) =>
  followUpSchema.extend({
    follow_up_date: followUpSchema.shape.follow_up_date.refine((date) => !date || date >= today, LATER),
  })

export const lostReasonSchema = z.object({ lost_reason: optional(LENGTH.lostReason) })
