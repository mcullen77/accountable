import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { lostReasonSchema } from '../lib/schemas'
import { TextArea } from './Field'
import { FormDialog } from './FormDialog'

interface Props {
  dealName: string
  onConfirm: (reason: string | null) => void
  onClose: () => void
}

/** Asks for an optional reason before a deal moves to Lost. Closing it leaves the deal where it was. */
export function LostReasonDialog({ dealName, onConfirm, onClose }: Props) {
  const form = useForm<z.input<typeof lostReasonSchema>, unknown, z.output<typeof lostReasonSchema>>({
    resolver: zodResolver(lostReasonSchema),
    defaultValues: { lost_reason: '' },
  })
  return (
    <FormDialog
      title={`Mark ${dealName} as lost?`}
      saveLabel="Mark as lost"
      form={form}
      onSave={async ({ lost_reason }) => onConfirm(lost_reason)}
      onClose={onClose}
    >
      <TextArea label="Reason" hint="Optional" error={form.formState.errors.lost_reason?.message} {...form.register('lost_reason')} />
    </FormDialog>
  )
}
