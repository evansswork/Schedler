import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { api } from '@/lib/api'
import type { components } from '@/lib/api-types'
import { queryKeys } from '@/lib/queryKeys'

export type Config = components['schemas']['ConfigRead']

export function useConfig() {
  return useQuery({ queryKey: queryKeys.config, queryFn: () => api<Config>('/settings/config') })
}

/** PUT a setting, then refresh everything that reads it (mode banner, health, accounts). */
export function useSaveSetting<Body, Res>(path: string, success: (res: Res) => string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: Body) => api<Res>(`/settings/${path}`, { method: 'PUT', json: body }),
    onSuccess: (res) => {
      toast.success(success(res))
      void queryClient.invalidateQueries()
    },
    onError: (err) => toast.error(err.message),
  })
}
