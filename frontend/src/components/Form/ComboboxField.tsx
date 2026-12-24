import type { ComponentProps } from 'react'

import { Controller } from 'react-hook-form'

import type { FieldValues, Form, Path } from '@/lib/form'
import { Combobox } from './Combobox'

type ChoiceProps = Omit<ComponentProps<typeof Combobox>, 'value' | 'onChange' | 'onBlur' | 'error' | 'ref'>

interface Props<Input extends FieldValues, Output> extends ChoiceProps {
  form: Form<Input, Output>
  name: Path<Input>
  onChosen?: (id: number | null) => void
}

/** A searchable select as one of a form's fields. */
export function ComboboxField<Input extends FieldValues, Output>(props: Props<Input, Output>) {
  const { form, name, onChosen, ...choice } = props
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <Combobox
          {...field}
          {...choice}
          error={fieldState.error?.message}
          onChange={(id) => {
            field.onChange(id)
            onChosen?.(id)
          }}
        />
      )}
    />
  )
}
