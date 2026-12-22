import { type ReactNode, useState } from 'react'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError, messageOf } from '../api/client'
import { Button } from './Button'
import { Dialog, DialogButtons, Problem } from './Dialog'

interface Props<Input extends FieldValues, Output> {
  title: string
  saveLabel: string
  form: UseFormReturn<Input, unknown, Output>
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
      const other: string[] = []
      for (const [field, message] of Object.entries(error instanceof ApiError ? error.errors : {})) {
        if (field in form.getValues()) form.setError(field as Path<Input>, { message }, { shouldFocus: true })
        else other.push(message)
      }
      if (other.length || !(error instanceof ApiError && error.status === 422)) {
        setProblem(other.join('. ') || messageOf(error))
      }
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
