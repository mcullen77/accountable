// Everything the screens read from the API.
import { useCallback, useEffect, useRef } from 'react'

import { queryOptions, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'

import { api } from './client'
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DealDetail,
  DeleteImpact,
  Meta,
  Organization,
  OrganizationDetail,
  Pipeline,
  RecordKind,
  SearchResults,
} from './types'

/** Data that is loading, loaded or failed to load. */
export type Loadable<T> = UseQueryResult<T>

interface Rows {
  organizations: Organization
  contacts: Contact
  deals: Deal
}

export interface Details {
  organizations: OrganizationDetail
  contacts: ContactDetail
  deals: DealDetail
}

const META_KEY = 'meta'
const META_REFRESH_MS = 60_000

const get = <T>(key: readonly unknown[], path: string) =>
  queryOptions({ queryKey: key, queryFn: ({ signal }) => api<T>(path, { signal }) })

export const pipelineQuery = get<Pipeline>(['pipeline'], '/pipeline')

/** Rechecked every minute and when the window is used again, so the app notices midnight. */
export const useLoadMeta = () => useQuery({ ...get<Meta>([META_KEY], '/meta'), refetchInterval: META_REFRESH_MS })
export const useDashboard = () => useQuery(get<Dashboard>(['dashboard'], '/dashboard'))
export const usePipeline = () => useQuery(pipelineQuery)
export const useList = <K extends RecordKind>(kind: K) => useQuery(get<Rows[K][]>([kind], `/${kind}`))
export const useRecord = <K extends RecordKind>(kind: K, id: number) =>
  useQuery(get<Details[K]>([kind, id], `/${kind}/${id}`))
export const useTimeline = (kind: RecordKind, id: number) =>
  useQuery(get<Activity[]>([kind, id, 'timeline'], `/${kind}/${id}/timeline`))

/** Never kept, so a delete always counts what is linked now. */
export const useDeleteImpact = <K extends RecordKind>(kind: K, id: number) =>
  useQuery({ ...get<DeleteImpact[K]>([kind, id, 'delete-impact'], `/${kind}/${id}/delete-impact`), gcTime: 0 })

export const useSearch = (text: string) =>
  useQuery({ ...get<SearchResults>(['search', text], `/search?q=${encodeURIComponent(text)}`), enabled: text !== '' })

/** Asks for the board when it is needed, for a page that doesn't show it. */
export function useFetchPipeline() {
  const client = useQueryClient()
  return useCallback(() => client.fetchQuery(pipelineQuery), [client])
}

export function useMeta(): Meta {
  const { data } = useLoadMeta()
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
      void client.invalidateQueries({ predicate: (query) => query.queryKey[0] !== META_KEY })
    }
    shown.current = today
  }, [client, today])
}
