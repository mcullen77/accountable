import { describe, expect, test } from 'vitest'
import type { ZodType } from 'zod'
import { activitySchema, contactSchema, dealSchema, followUpSchema, lostReasonSchema, organizationSchema } from './schemas'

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
