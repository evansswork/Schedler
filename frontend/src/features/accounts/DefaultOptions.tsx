import { useMutation, useQueryClient } from '@tanstack/react-query'
import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { PlatformOptions } from '@/features/options/PlatformOptions'
import { optionSummary } from '@/features/options/summary'
import { api, type Account, type PostOptions } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

/** The options every new post on this account starts with (changeable per post in the composer). */
export function DefaultOptions({ account }: { account: Account }) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<PostOptions>(account.post_options)
  const dirty = JSON.stringify(draft) !== JSON.stringify(account.post_options)
  const save = useMutation({
    mutationFn: () =>
      api<Account>(`/accounts/${account.id}`, {
        method: 'PATCH',
        json: { post_options: draft },
      }),
    onSuccess: (saved) => {
      toast.success(`Opsi bawaan ${saved.label} disimpan.`)
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts })
    },
    onError: (err) => toast.error(err.message),
  })
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-medium [&::-webkit-details-marker]:hidden">
        <SlidersHorizontal aria-hidden className="text-primary size-4" />
        Opsi bawaan post
        <span className="text-muted-foreground ml-auto truncate text-[12px] font-normal">
          {optionSummary(account.platform, account.post_options)}
        </span>
      </summary>
      <div className="space-y-3 pt-3">
        <PlatformOptions
          platform={account.platform}
          value={draft}
          onChange={setDraft}
          ytAccounts={[account]}
        />
        <div className="flex justify-end gap-2">
          {dirty && (
            <Button variant="ghost" size="sm" onClick={() => setDraft(account.post_options)}>
              Batal
            </Button>
          )}
          <Button size="sm" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
            Simpan opsi
          </Button>
        </div>
      </div>
    </details>
  )
}
