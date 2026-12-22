import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { type ActivityOwner, useSaveActivity, useToday } from '../api/queries'
import type { Activity, LoggedKind } from '../api/types'
import { activitySchema } from '../lib/schemas'
import styles from './ActivityDialog.module.css'
import { ACTIVITY_ICONS, KIND_NAMES } from './activityKinds'
import { CheckField, Pair, TextArea, TextField } from './Field'
import { FormDialog } from './FormDialog'

const KINDS: LoggedKind[] = ['note', 'call', 'email']

/** Logs a new activity on a contact or deal, or edits one. */
export function ActivityDialog({ target, onClose }: { target: Activity | ActivityOwner; onClose: () => void }) {
  const today = useToday()
  const activity = 'id' in target ? target : null
  const save = useSaveActivity(target)
  const form = useForm<z.input<typeof activitySchema>, unknown, z.output<typeof activitySchema>>({
    resolver: zodResolver(activitySchema),
    mode: 'onTouched',
    defaultValues: {
      kind: activity ? (activity.kind as LoggedKind) : 'note',
      description: activity?.description ?? '',
      occurred_at: activity?.occurred_at.slice(0, 16) ?? `${today}T${new Date().toTimeString().slice(0, 5)}`,
      follow_up_date: activity?.follow_up_date ?? '',
      done: activity?.done ?? false,
    },
  })
  const { errors } = form.formState
  const hasFollowUp = form.watch('follow_up_date') !== ''
  return (
    <FormDialog
      title={activity ? 'Edit activity' : 'Log activity'}
      saveLabel="Save activity"
      form={form}
      onSave={async (values) => {
        await save.mutateAsync(values)
        toast.success('Activity saved')
      }}
      onClose={onClose}
    >
      <fieldset className={styles.kinds}>
        <legend>Type</legend>
        <div className={styles.options}>
          {KINDS.map((kind) => {
            const Icon = ACTIVITY_ICONS[kind]
            return (
              <label key={kind}>
                <input type="radio" value={kind} {...form.register('kind')} />
                <Icon size={15} aria-hidden />
                {KIND_NAMES[kind]}
              </label>
            )
          })}
        </div>
      </fieldset>
      <TextArea label="Description" required error={errors.description?.message} {...form.register('description')} />
      <Pair>
        <TextField
          label="Date and time"
          required
          type="datetime-local"
          max="9999-12-31T23:59"
          error={errors.occurred_at?.message}
          {...form.register('occurred_at')}
        />
        <TextField
          label="Follow-up date"
          type="date"
          max="9999-12-31"
          hint="Optional"
          error={errors.follow_up_date?.message}
          {...form.register('follow_up_date')}
        />
      </Pair>
      {activity && hasFollowUp && <CheckField label="Follow-up done" {...form.register('done')} />}
    </FormDialog>
  )
}
