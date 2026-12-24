import { type ReactNode, useState } from 'react'

import { ApiError, HTTP, messageOf } from '@/api/client'
import type { FieldValues, Form, Path } from '@/lib/form'
import { Button } from '@/components/Button/Button'
import { Dialog, DialogButtons, Problem } from '@/components/Dialog/Dialog'

interface Props<Input extends FieldValues, Output> {
  title: string
  saveLabel: string
  form: Form<Input, Output>
  onSave: (values: Output) => Promise<unknown>
  onClose: () => void
  children: ReactNode
}

/** A form in a dialog. It stays open if the save fails, with the API's messages beside their fields. */
export function FormDialog<Input extends FieldValues, Output>(props: Props<Input, Output>) {
  const { title, saveLabel, form, onSave, onClose, children } = props
  const [problem, setProblem] = useState('')
  const submit = form.handleSubmit(async (values) => {
    setProblem('')
    try {
      await onSave(values)
      onClose()
    } catch (error) {
      setProblem(showErrors(form, error))
    }
  })
  return (
    <Dialog title={title} onClose={onClose} closeOnClickOutside={false}>
      <form noValidate onSubmit={(event) => void submit(event)}>
        {children}
        {problem && <Problem>{problem}</Problem>}
        <DialogButtons>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" look="primary" disabled={form.formState.isSubmitting}>
            {saveLabel}
          </Button>
        </DialogButtons>
      </form>
    </Dialog>
  )
}

/** Put each message beside its field, and return what is left to say about the form as a whole. */
function showErrors<Input extends FieldValues, Output>(form: Form<Input, Output>, error: unknown) {
  if (!(error instanceof ApiError)) return messageOf(error)
  const messages = Object.entries(error.errors)
  const isField = (name: string) => name in form.getValues()
  // Only the first is focused, because a field that loses the focus is checked again, which clears its message
  const first = Object.keys(form.getValues()).find((name) => name in error.errors)
  for (const [field, message] of messages.filter(([name]) => isField(name))) {
    form.setError(field as Path<Input>, { message }, { shouldFocus: field === first })
  }
  const others = messages.filter(([name]) => !isField(name)).map(([, message]) => message)
  if (others.length) return others.join('. ')
  return error.status === HTTP.INVALID ? '' : error.message
}
