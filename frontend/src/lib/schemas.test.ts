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
const ACTIVITY = {
  kind: 'call',
  description: 'Spoke',
  occurred_at: '2026-12-22T14:05',
  follow_up_date: '',
  done: false,
}
const FOLLOW_UP = { about: 'deal', record_id: 1, kind: 'call', description: 'Ring back', follow_up_date: '2026-12-23' }

const FORMS = {
  organization: { schema: organizationSchema, valid: ORGANIZATION },
  contact: { schema: contactSchema, valid: CONTACT },
  deal: { schema: dealSchema, valid: DEAL },
  activity: { schema: activitySchema, valid: ACTIVITY },
  'follow-up': { schema: followUpSchema, valid: FOLLOW_UP },
  'lost reason': { schema: lostReasonSchema, valid: {} },
}

function errors(schema: ZodType, values: object) {
  const result = schema.safeParse(values)
  return Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path[0], issue.message]))
}

const EMAIL = 'Enter a valid email, like sam@example.com'
const WEBSITE = 'Enter a valid website, like example.com'
const PROBABILITY = 'Enter a probability from 0 to 100'

describe('R6: messages', () => {
  test.each<[form: keyof typeof FORMS, field: string, value: unknown, message: string]>([
    ['organization', 'name', '  ', 'Enter a name'],
    ['organization', 'name', 'x'.repeat(201), 'Use 200 characters or fewer'],
    ['organization', 'industry', 'x'.repeat(101), 'Use 100 characters or fewer'],
    ['organization', 'notes', 'x'.repeat(5001), 'Use 5,000 characters or fewer'],
    ['organization', 'website', 'javascript:alert(1)', WEBSITE],
    ['organization', 'website', 'acme', WEBSITE],
    ['organization', 'website', 'ftp://acme.example', WEBSITE],
    ['contact', 'name', '', 'Enter a name'],
    ['contact', 'email', 'sam@', EMAIL],
    ['contact', 'phone', '1'.repeat(51), 'Use 50 characters or fewer'],
    ['deal', 'organization_id', null, 'Choose an organization'],
    ['deal', 'value_cents', '', 'Enter a value'],
    ['deal', 'value_cents', '-5', 'Enter a value of 0 or more'],
    ['deal', 'value_cents', 'lots', 'Enter a value of 0 or more'],
    ['deal', 'value_cents', '10.50', 'Enter a whole number of dollars'],
    ['deal', 'value_cents', '1000000001', 'Enter a value of $1 billion or less'],
    ['deal', 'probability', '101', PROBABILITY],
    ['deal', 'probability', '', PROBABILITY],
    ['deal', 'probability', '-1', PROBABILITY],
    ['deal', 'probability', '33.5', PROBABILITY],
    ['deal', 'close_date', '', 'Choose a close date'],
    ['activity', 'description', ' ', 'Enter a description'],
    ['activity', 'occurred_at', '', 'Choose a date and time'],
    ['follow-up', 'record_id', null, 'Choose a deal or contact'],
    ['follow-up', 'description', ' ', 'Enter a description'],
    ['follow-up', 'follow_up_date', '', 'Choose a follow-up date'],
    ['lost reason', 'lost_reason', 'x'.repeat(501), 'Use 500 characters or fewer'],
  ])('%s form, %s of %j', (...[form, field, value, message]) => {
    const { schema, valid } = FORMS[form]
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
  test.each([
    ['2025-01-01T09:00', {}],
    [`${TODAY}T23:59`, {}],
    [`${TOMORROW}T00:00`, FUTURE],
    ['', { occurred_at: 'Choose a date and time' }],
  ])('an activity at "%s" gives %j', (occurred_at, expected) => {
    expect(errors(activitySchemaFor(TODAY), { ...ACTIVITY, occurred_at })).toEqual(expected)
  })
  test.each([
    ['activity', activitySchemaFor(TODAY), ACTIVITY],
    ['dashboard', followUpSchemaFor(TODAY), FOLLOW_UP],
  ])('a new follow-up in the %s form is today or later', (...[, schema, values]) => {
    expect(errors(schema, { ...values, follow_up_date: TODAY })).toEqual({})
    expect(errors(schema, { ...values, follow_up_date: YESTERDAY })).toEqual(LATER)
  })
  test('a follow-up added from the dashboard needs a date', () => {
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

  test.each([
    { stage: 'new', close_date: YESTERDAY, expected: OPEN },
    { stage: 'new', close_date: TODAY, expected: {} },
    { stage: 'new', close_date: TOMORROW, expected: {} },
    { stage: 'won', close_date: YESTERDAY, expected: {} },
    { stage: 'won', close_date: TODAY, expected: {} },
    { stage: 'lost', close_date: TOMORROW, expected: CLOSED },
    { stage: 'new', close_date: '', expected: { close_date: 'Choose a close date' } },
  ])('$stage on "$close_date" gives $expected', ({ expected, ...typed }) => {
    expect(errors(dealSchemaFor(TODAY), { ...DEAL, ...typed })).toEqual(expected)
  })
  test.each([
    { from: 'new', stage: 'proposal', close_date: YESTERDAY, expected: {} },
    { from: 'won', stage: 'new', close_date: YESTERDAY, expected: {} },
    { from: 'new', stage: 'won', close_date: TOMORROW, expected: CLOSED },
  ] as const)('a saved date of $close_date, moved from $from to $stage, gives $expected', (move) => {
    const { from, stage, close_date, expected } = move
    const schema = dealSchemaFor(TODAY, { stage: from, close_date })
    expect(errors(schema, { ...DEAL, stage, close_date })).toEqual(expected)
  })
  test('are checked while other fields are wrong', () => {
    expect(errors(dealSchemaFor(TODAY), { ...DEAL, name: '', close_date: YESTERDAY })).toEqual({
      name: 'Enter a name',
      ...OPEN,
    })
  })
})
