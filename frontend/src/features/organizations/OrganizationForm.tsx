import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { listQuery, useSaveRecord } from '../../api/queries'
import type { Organization } from '../../api/types'
import { TextArea, TextField } from '../../components/Field'
import { FormDialog } from '../../components/FormDialog'
import { organizationSchema } from '../../lib/schemas'

export function OrganizationForm({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const save = useSaveRecord('organizations', organization?.id)
  const { data: organizations = [] } = useQuery(listQuery('organizations'))
  const industries = [...new Set(organizations.map(({ industry }) => industry))].filter((name) => name !== null).sort()
  const form = useForm<z.input<typeof organizationSchema>, unknown, z.output<typeof organizationSchema>>({
    resolver: zodResolver(organizationSchema),
    mode: 'onTouched',
    defaultValues: {
      name: organization?.name ?? '',
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  })
  const { errors } = form.formState
  return (
    <FormDialog
      title={organization ? 'Edit organization' : 'New organization'}
      saveLabel="Save organization"
      form={form}
      onSave={async (values) => {
        await save.mutateAsync(values)
        toast.success('Organization saved')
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
