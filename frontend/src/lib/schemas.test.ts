import { describe, expect, test } from 'vitest'
import type { ZodType } from 'zod'
import {
  activitySchema,
  activitySchemaFor,
  contactSchema,
  dealSchema,
  dealSchemaFor,
  followUpSchema,
  followUpSchemaFor,
  lostReasonSchema,
  organizationSchema,
} from './schemas'

const ORGANIZATION = { name: 'Acme', website: '', industry: '', notes: '' }
const CONTACT = { name: 'Sam', email: '', phone: '', job_title: '', organization_id: null, status: 'lead' }
const DEAL = {
  name: 'Renewal', organization_id: 1, main_contact_id: null, stage: 'new', value_cents: '48,200', probability: '10',
  close_date: '2027-01-21', lost_reason: '',
} // prettier-ignore
const ACTIVITY = { kind: 'call', description: 'Spoke', occurred_at: '2026-12-22T14:05', follow_up_date: '', done: false }
const FOLLOW_UP = { about: 'deal', record_id: 1, kind: 'call', description: 'Ring back', follow_up_date: '2026-12-23' }

function errors(schema: ZodType, values: object) {
  const result = schema.safeParse(values)
  return Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path[0], issue.message]))
}

const EMAIL = 'Enter a valid email, like sam@example.com'
const WEBSITE = 'Enter a valid website, like example.com'
const PROBABILITY = 'Enter a probability from 0 to 100'

describe('R6: messages', () => {
  test.each<[string, ZodType, object, string, unknown, string]>([
    ['organization', organizationSchema, ORGANIZATION, 'name', '  ', 'Enter a name'],
    ['organization', organizationSchema, ORGANIZATION, 'name', 'x'.repeat(201), 'Use 200 characters or fewer'],
    ['organization', organizationSchema, ORGANIZATION, 'industry', 'x'.repeat(101), 'Use 100 characters or fewer'],
    ['organization', organizationSchema, ORGANIZATION, 'notes', 'x'.repeat(5001), 'Use 5,000 characters or fewer'],
    ['organization', organizationSchema, ORGANIZATION, 'website', 'javascript:alert(1)', WEBSITE],
    ['organization', organizationSchema, ORGANIZATION, 'website', 'acme', WEBSITE],
    ['organization', organizationSchema, ORGANIZATION, 'website', 'ftp://acme.example', WEBSITE],
    ['contact', contactSchema, CONTACT, 'name', '', 'Enter a name'],
    ['contact', contactSchema, CONTACT, 'email', 'sam@', EMAIL],
    ['contact', contactSchema, CONTACT, 'phone', '1'.repeat(51), 'Use 50 characters or fewer'],
    ['deal', dealSchema, DEAL, 'organization_id', null, 'Choose an organization'],
    ['deal', dealSchema, DEAL, 'value_cents', '', 'Enter a value'],
    ['deal', dealSchema, DEAL, 'value_cents', '-5', 'Enter a value of 0 or more'],
    ['deal', dealSchema, DEAL, 'value_cents', 'lots', 'Enter a value of 0 or more'],
    ['deal', dealSchema, DEAL, 'value_cents', '10.50', 'Enter a whole number of dollars'],
    ['deal', dealSchema, DEAL, 'value_cents', '1000000001', 'Enter a value of $1 billion or less'],
    ['deal', dealSchema, DEAL, 'probability', '101', PROBABILITY],
    ['deal', dealSchema, DEAL, 'probability', '', PROBABILITY],
    ['deal', dealSchema, DEAL, 'probability', '-1', PROBABILITY],
    ['deal', dealSchema, DEAL, 'probability', '33.5', PROBABILITY],
    ['deal', dealSchema, DEAL, 'close_date', '', 'Choose a close date'],
    ['activity', activitySchema, ACTIVITY, 'description', ' ', 'Enter a description'],
    ['activity', activitySchema, ACTIVITY, 'occurred_at', '', 'Choose a date and time'],
    ['follow-up', followUpSchema, FOLLOW_UP, 'record_id', null, 'Choose a deal or contact'],
    ['follow-up', followUpSchema, FOLLOW_UP, 'description', ' ', 'Enter a description'],
    ['follow-up', followUpSchema, FOLLOW_UP, 'follow_up_date', '', 'Choose a follow-up date'],
    ['lost reason', lostReasonSchema, {}, 'lost_reason', 'x'.repeat(501), 'Use 500 characters or fewer'],
  ])('%s: %#', (_form, schema, valid, field, value, message) => {
    expect(errors(schema, { ...valid, [field]: value })).toEqual({ [field]: message })
  })
})

test('R7: a contact needs only a name, and a deal needs an organization', () => {
  expect(contactSchema.parse(CONTACT)).toEqual({ ...CONTACT, email: null, phone: null, job_title: null })
  expect(Object.keys(errors(dealSchema, { ...DEAL, name: '', organization_id: null, value_cents: '' }))).toEqual([
    'name',
    'organization_id',
    'value_cents',
  ])
})

test('text is trimmed and money becomes cents', () => {
  expect(organizationSchema.parse({ ...ORGANIZATION, name: ' Acme ' })).toMatchObject({ name: 'Acme', website: null })
  expect(dealSchema.parse(DEAL)).toMatchObject({ value_cents: 4_820_000, probability: 10, lost_reason: null })
  expect(dealSchema.parse({ ...DEAL, value_cents: '$0' }).value_cents).toBe(0)
})

test.each(['acme.example', 'acme.example:8080/a?b=c', 'https://www.acme.example', 'bücher.example'])(
  'website %s is accepted',
  (website) => expect(errors(organizationSchema, { ...ORGANIZATION, website })).toEqual({}),
)

const [YESTERDAY, TODAY, TOMORROW] = ['2026-12-21', '2026-12-22', '2026-12-23']
const LATER = { follow_up_date: 'Choose today or later' }

describe('A9: activity dates', () => {
  const FUTURE = { occurred_at: 'Choose now or earlier. For something still to do, add a follow-up date' }
  test('an activity can be in the past but not on a later day', () => {
    const check = (occurred_at: string) => errors(activitySchemaFor(TODAY), { ...ACTIVITY, occurred_at })
    expect(check('2025-01-01T09:00')).toEqual({})
    expect(check(`${TODAY}T23:59`)).toEqual({})
    expect(check(`${TOMORROW}T00:00`)).toEqual(FUTURE)
    expect(check('')).toEqual({ occurred_at: 'Choose a date and time' })
  })
  test('a new follow-up is today or later', () => {
    for (const [schema, values] of [[activitySchemaFor(TODAY), ACTIVITY], [followUpSchemaFor(TODAY), FOLLOW_UP]] as const) {
      expect(errors(schema, { ...values, follow_up_date: TODAY })).toEqual({})
      expect(errors(schema, { ...values, follow_up_date: YESTERDAY })).toEqual(LATER)
    }
    expect(errors(followUpSchemaFor(TODAY), { ...FOLLOW_UP, follow_up_date: '' })).toEqual({
      follow_up_date: 'Choose a follow-up date',
    })
  })
  test('saved dates are left alone', () => {
    const saved = { occurred_at: `${TOMORROW}T09:00:00`, follow_up_date: YESTERDAY }
    const values = { ...ACTIVITY, occurred_at: `${TOMORROW}T09:00`, follow_up_date: YESTERDAY }
    expect(errors(activitySchemaFor(TODAY, saved), values)).toEqual({})
    expect(errors(activitySchemaFor(TODAY, saved), { ...values, follow_up_date: '2026-12-20' })).toEqual(LATER)
  })
})

describe('P14: close dates', () => {
  const OPEN = { close_date: 'Choose today or later while the deal is open' }
  const CLOSED = { close_date: 'Choose today or earlier for a deal that is won or lost' }
  const check = (stage: string, close_date: string, saved?: Parameters<typeof dealSchemaFor>[1]) =>
    errors(dealSchemaFor(TODAY, saved), { ...DEAL, stage, close_date })

  test('fit the stage', () => {
    expect([check('new', YESTERDAY), check('new', TODAY), check('new', TOMORROW)]).toEqual([OPEN, {}, {}])
    expect([check('won', YESTERDAY), check('won', TODAY), check('lost', TOMORROW)]).toEqual([{}, {}, CLOSED])
    expect(check('new', '')).toEqual({ close_date: 'Choose a close date' })
  })
  test('are left alone when saved, unless the deal closes now', () => {
    expect(check('proposal', YESTERDAY, { stage: 'new', close_date: YESTERDAY })).toEqual({})
    expect(check('new', YESTERDAY, { stage: 'won', close_date: YESTERDAY })).toEqual({})
    expect(check('won', TOMORROW, { stage: 'new', close_date: TOMORROW })).toEqual(CLOSED)
  })
  test('are checked while other fields are wrong', () => {
    expect(errors(dealSchemaFor(TODAY), { ...DEAL, name: '', close_date: YESTERDAY })).toEqual({ name: 'Enter a name', ...OPEN })
  })
})
