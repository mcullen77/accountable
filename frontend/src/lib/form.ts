// The form library, used only through this file and components/ComboboxField.tsx.
import { zodResolver } from '@hookform/resolvers/zod'
import { type DefaultValues, type FieldValues, type Resolver, useForm, type UseFormReturn } from 'react-hook-form'
import type { z } from 'zod'

export type { FieldValues, Path, UseFormRegisterReturn as RegisteredField } from 'react-hook-form'

export type Form<Input extends FieldValues, Output> = UseFormReturn<Input, unknown, Output>

/** A form checked by a schema. A field's errors show once it is left, and all of them on save. */
export function useSchemaForm<Input extends FieldValues, Output extends FieldValues>(
  schema: z.ZodType<Output, Input>,
  defaultValues: DefaultValues<Input>,
): Form<Input, Output> {
  const resolver = zodResolver(schema) as Resolver<Input, unknown, Output>
  return useForm<Input, unknown, Output>({ resolver, mode: 'onTouched', defaultValues })
}
