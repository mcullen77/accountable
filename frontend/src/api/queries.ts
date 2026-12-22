import { QueryClient, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { ApiError, api } from './client'
import type {
  Activity,
  ActivityInput,
  Contact,
  ContactDetail,
  ContactInput,
  Dashboard,
  Deal,
  DealDetail,
  DealInput,
  DeleteImpact,
  Meta,
  Organization,
  OrganizationDetail,
  OrganizationInput,
  Pipeline,
  RecordKind,
  SearchResults,
} from './types'

interface Rows {
  organizations: Organization
  contacts: Contact
  deals: Deal
}
interface Details {
  organizations: OrganizationDetail
  contacts: ContactDetail
  deals: DealDetail
}
interface Inputs {
  organizations: OrganizationInput
  contacts: ContactInput
  deals: DealInput
}

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // The API is on this computer, so it works with no internet connection
        networkMode: 'always',
        retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status >= 400),
      },
      mutations: { networkMode: 'always' },
    },
  })
}

const get = <T>(key: readonly unknown[], path: string) =>
  queryOptions({ queryKey: key, queryFn: ({ signal }) => api<T>(path, { signal }) })

/** Rechecked every minute and when the window is used again, so the app notices midnight. */
export const metaQuery = { ...get<Meta>(['meta'], '/meta'), refetchInterval: 60_000 }
export const dashboardQuery = get<Dashboard>(['dashboard'], '/dashboard')
export const pipelineQuery = get<Pipeline>(['pipeline'], '/pipeline')
export const listQuery = <K extends RecordKind>(kind: K) => get<Rows[K][]>([kind], `/${kind}`)
export const recordQuery = <K extends RecordKind>(kind: K, id: number) => get<Details[K]>([kind, id], `/${kind}/${id}`)
export const timelineQuery = (kind: RecordKind, id: number) =>
  get<Activity[]>([kind, id, 'timeline'], `/${kind}/${id}/timeline`)
export const impactQuery = <K extends RecordKind>(kind: K, id: number) =>
  get<DeleteImpact[K]>([kind, id, 'delete-impact'], `/${kind}/${id}/delete-impact`)
export const searchQuery = (text: string) => get<SearchResults>(['search', text], `/search?q=${encodeURIComponent(text)}`)

export function useMeta(): Meta {
  const { data } = useQuery(metaQuery)
  if (!data) throw new Error('useMeta needs the layout to have loaded the meta data')
  return data
}

/** Today's date from the backend, so the browser and the backend always agree. */
export const useToday = () => useMeta().today

/** Refresh every figure when the date changes, because lateness and the last 12 months depend on it. */
export function useRefreshAtMidnight(today: string | undefined) {
  const client = useQueryClient()
  const shown = useRef(today)
  useEffect(() => {
    if (shown.current && today && shown.current !== today) {
      void client.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'meta' })
    }
    shown.current = today
  }, [client, today])
}

/** After any change, everything on screen may be different: totals, counts and timelines. */
export const refreshAfterChange = (client: QueryClient) => client.invalidateQueries()

export function useSaveRecord<K extends RecordKind>(kind: K, id?: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: Inputs[K]) =>
      api<Details[K]>(id === undefined ? `/${kind}` : `/${kind}/${id}`, { method: id === undefined ? 'POST' : 'PUT', body }),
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

export type ActivityOwner = { contact_id: number } | { deal_id: number }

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
