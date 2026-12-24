import { useSaveRecord } from '@/api/mutations'
import { useList } from '@/api/queries'
import type { Organization } from '@/api/types'
import { useSchemaForm } from '@/lib/form'
import { notify } from '@/lib/notify'
import { organizationSchema } from '@/lib/schemas'
import { TextArea, TextField } from '@/components/Form/Field'
import { FormDialog } from '@/components/Form/FormDialog'

const BLANK = { name: '', website: '', industry: '', notes: '' }

const savedValues = ({ name, website, industry, notes }: Organization) => ({
  name,
  website: website ?? '',
  industry: industry ?? '',
  notes: notes ?? '',
})

export function OrganizationForm({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const save = useSaveRecord('organizations', organization?.id)
  const { data: organizations = [] } = useList('organizations')
  const industries = [...new Set(organizations.map(({ industry }) => industry))].filter((name) => name !== null).sort()
  const form = useSchemaForm(organizationSchema, organization ? savedValues(organization) : BLANK)
  const { errors } = form.formState
  return (
    <FormDialog
      title={organization ? 'Edit organization' : 'New organization'}
      saveLabel="Save organization"
      form={form}
      onSave={async (values) => {
        await save.mutateAsync(values)
        notify.success('Organization saved')
      }}
      onClose={onClose}
    >
      <TextField label="Name" required error={errors.name?.message} {...form.register('name')} />
      <TextField label="Website" error={errors.website?.message} {...form.register('website')} />
      <TextField label="Industry" list="industries" error={errors.industry?.message} {...form.register('industry')} />
      <datalist id="industries">
        {industries.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <TextArea label="Notes" error={errors.notes?.message} {...form.register('notes')} />
    </FormDialog>
  )
}
