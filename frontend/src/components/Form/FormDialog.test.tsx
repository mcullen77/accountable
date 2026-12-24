import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { z } from 'zod'

import { ApiError } from '@/api/client'
import { useSchemaForm } from '@/lib/form'
import { Mail, Phone } from '@/components/icons'
import { ChoiceField } from './ChoiceField'
import { TextField } from './Field'
import { FormDialog } from './FormDialog'

const SCHEMA = z.object({ city: z.string().min(1, 'Enter a city'), street: z.string(), send_by: z.string() })
const METHODS = [
  { value: 'email', name: 'Email', icon: Mail },
  { value: 'call', name: 'Call', icon: Phone },
]

const onSave = vi.fn<(values: z.output<typeof SCHEMA>) => Promise<unknown>>()
const onClose = vi.fn()
beforeEach(() => {
  onSave.mockReset().mockResolvedValue(undefined)
  onClose.mockReset()
  render(<AddressForm />)
})

function AddressForm() {
  const form = useSchemaForm(SCHEMA, { city: 'Leeds', street: '', send_by: 'email' })
  const { errors } = form.formState
  return (
    <FormDialog title="Address" saveLabel="Save address" form={form} onSave={onSave} onClose={onClose}>
      <TextField label="City" required hint="Where it is" error={errors.city?.message} {...form.register('city')} />
      <TextField label="Street" error={errors.street?.message} {...form.register('street')} />
      <ChoiceField label="Send by" options={METHODS} field={form.register('send_by')} />
    </FormDialog>
  )
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'Save address' }))
const city = () => screen.getByLabelText('City (required)')

test('saves what was typed and chosen, then closes', async () => {
  expect(screen.getByRole('group', { name: 'Send by' })).toBeVisible()
  expect(screen.getByRole('radio', { name: 'Email' })).toBeChecked()
  await userEvent.click(screen.getByRole('radio', { name: 'Call' }))
  expect(screen.getByRole('radio', { name: 'Email' })).not.toBeChecked()
  await userEvent.type(screen.getByLabelText('Street'), 'Park Row')
  await save()
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(onSave.mock.calls[0][0]).toEqual({ city: 'Leeds', street: 'Park Row', send_by: 'call' })
})

test("a field's hint gives way to its error", async () => {
  expect(city()).toHaveAccessibleDescription('Where it is')
  await userEvent.clear(city())
  await save()
  await waitFor(() => expect(city()).toHaveAccessibleDescription('Enter a city'))
  expect(onSave).not.toHaveBeenCalled()
})

test('a click outside keeps it open, and Escape closes it', async () => {
  const overlay = screen.getByRole('dialog').parentElement as HTMLElement
  await userEvent.click(overlay)
  expect(onClose).not.toHaveBeenCalled()
  await userEvent.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledOnce()
})

describe('when the save fails, it stays open', () => {
  test.each([
    ['the reason', new ApiError(409, { detail: 'It has already gone' }), 'It has already gone'],
    [
      'messages for fields it does not have',
      new ApiError(422, {
        detail: 'Check the form',
        errors: { country: 'Choose a country', planet: 'Choose a planet' },
      }),
      'Choose a country. Choose a planet',
    ],
    ['any other error', new Error('Out of memory'), 'Out of memory'],
  ])('with %s', async (_case, error, message) => {
    onSave.mockRejectedValueOnce(error)
    await save()
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(onClose).not.toHaveBeenCalled()
    // Saving again clears the message
    await save()
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(screen.queryByRole('alert')).toBeNull()
  })

  test('with a message beside every refused field, and the first one focused', async () => {
    const errors = { street: 'No such street', city: 'No such city' }
    onSave.mockRejectedValueOnce(new ApiError(422, { detail: 'Check the form', errors }))
    await save()
    await waitFor(() => expect(city()).toHaveAccessibleDescription('No such city'))
    expect(screen.getByLabelText('Street')).toHaveAccessibleDescription('No such street')
    expect(city()).toHaveFocus()
  })

  test("with the API's message beside its field, and the rest above the buttons", async () => {
    const errors = { city: 'No such city', country: 'Choose a country' }
    onSave.mockRejectedValueOnce(new ApiError(422, { detail: 'Check the form', errors }))
    await save()
    await waitFor(() => expect(city()).toHaveAccessibleDescription('No such city'))
    expect(city()).toHaveFocus()
    expect(screen.getByRole('alert')).toHaveTextContent(/^Choose a country$/)
    expect(onClose).not.toHaveBeenCalled()
  })
})
