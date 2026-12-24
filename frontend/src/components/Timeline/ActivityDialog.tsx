import { type ActivityOwner, useSaveActivity } from '@/api/mutations'
import { useToday } from '@/api/queries'
import type { Activity, LoggedKind } from '@/api/types'
import { useSchemaForm } from '@/lib/form'
import { LAST_DATE, minuteOf } from '@/lib/format'
import { notify } from '@/lib/notify'
import { activitySchemaFor } from '@/lib/schemas'
import { LOGGED_KINDS } from '@/components/ActivityList/activityKinds'
import { ChoiceField } from '@/components/Form/ChoiceField'
import { CheckField, Pair, TextArea, TextField } from '@/components/Form/Field'
import { FormDialog } from '@/components/Form/FormDialog'

const TIME_LENGTH = 'HH:MM'.length

const blankValues = (today: string) => ({
  kind: 'note' as LoggedKind,
  description: '',
  occurred_at: `${today}T${new Date().toTimeString().slice(0, TIME_LENGTH)}`,
  follow_up_date: '',
  done: false,
})

const savedValues = (activity: Activity) => ({
  kind: activity.kind as LoggedKind,
  description: activity.description ?? '',
  occurred_at: minuteOf(activity.occurred_at),
  follow_up_date: activity.follow_up_date ?? '',
  done: activity.done,
})

/** Logs a new activity on a contact or deal, or edits one. */
export function ActivityDialog({ target, onClose }: { target: Activity | ActivityOwner; onClose: () => void }) {
  const today = useToday()
  const activity = 'id' in target ? target : null
  const save = useSaveActivity(target)
  const form = useSchemaForm(activitySchemaFor(today, activity), activity ? savedValues(activity) : blankValues(today))
  const { errors } = form.formState
  const hasFollowUp = form.watch('follow_up_date') !== ''
  return (
    <FormDialog
      title={activity ? 'Edit activity' : 'Log activity'}
      saveLabel="Save activity"
      form={form}
      onSave={async (values) => {
        await save.mutateAsync(values)
        notify.success('Activity saved')
      }}
      onClose={onClose}
    >
      <ChoiceField label="Type" options={LOGGED_KINDS} field={form.register('kind')} />
      <TextArea label="Description" required error={errors.description?.message} {...form.register('description')} />
      <Pair>
        <TextField
          label="Date and time"
          required
          type="datetime-local"
          max={`${today}T23:59`}
          error={errors.occurred_at?.message}
          {...form.register('occurred_at')}
        />
        <TextField
          label="Follow-up date"
          type="date"
          min={today}
          max={LAST_DATE}
          hint="Optional"
          error={errors.follow_up_date?.message}
          {...form.register('follow_up_date')}
        />
      </Pair>
      {activity && hasFollowUp && <CheckField label="Follow-up done" {...form.register('done')} />}
    </FormDialog>
  )
}
