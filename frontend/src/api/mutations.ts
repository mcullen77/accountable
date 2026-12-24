// Every change the screens make through the API, except moving a deal: see useMoveDeal.ts.
import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'

import { api } from './client'
import type { Details } from './queries'
import type { Activity, ActivityInput, ContactInput, DealInput, OrganizationInput, RecordKind } from './types'

interface Inputs {
  organizations: OrganizationInput
  contacts: ContactInput
  deals: DealInput
}

export type ActivityOwner = { contact_id: number } | { deal_id: number }

/** After any change, everything on screen may be different: totals, counts and timelines. */
export const refreshAfterChange = (client: QueryClient) => client.invalidateQueries()

/** Adds a record, or changes the one with this id. */
export function useSaveRecord<K extends RecordKind>(kind: K, id?: number) {
  const client = useQueryClient()
  const target = id === undefined ? { path: `/${kind}`, method: 'POST' } : { path: `/${kind}/${id}`, method: 'PUT' }
  return useMutation({
    mutationFn: (body: Inputs[K]) => api<Details[K]>(target.path, { method: target.method, body }),
    onSuccess: () => void refreshAfterChange(client),
  })
}

export function useDeleteRecord(kind: RecordKind, id: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api<void>(`/${kind}/${id}`, { method: 'DELETE' }),
    // Asking for the deleted record again would only give an error
    onSuccess: () =>
      void client.invalidateQueries({ predicate: ({ queryKey }) => !(queryKey[0] === kind && queryKey[1] === id) }),
  })
}

export function useSaveActivity(target: { id: number } | ActivityOwner) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: ActivityInput) =>
      'id' in target
        ? api<Activity>(`/activities/${target.id}`, { method: 'PUT', body })
        : api<Activity>('/activities', { method: 'POST', body: { ...body, ...target } }),
    onSuccess: () => void refreshAfterChange(client),
  })
}

export function useAddFollowUp() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: ActivityInput & ActivityOwner) => api<Activity>('/activities', { method: 'POST', body }),
    onSuccess: () => void refreshAfterChange(client),
  })
}

export function useDeleteActivity() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/activities/${id}`, { method: 'DELETE' }),
    onSuccess: () => void refreshAfterChange(client),
  })
}

export function useSetDone() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api<Activity>(`/activities/${id}/done`, { method: 'POST', body: { done } }),
    onSettled: () => refreshAfterChange(client),
  })
}
