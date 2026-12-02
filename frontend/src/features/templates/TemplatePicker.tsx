import { useMutation, useQueryClient } from '@tanstack/react-query'
import { BookText } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

import { useTemplates, type Template } from './useTemplates'

type Props = { text: string; onInsert: (block: string) => void }

/** "Template": insert a saved caption/hashtag block, or save the current text as one. */
export function TemplatePicker({ text, onInsert }: Props) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const templates = useTemplates(open)
  const save = useMutation({
    mutationFn: () => api<Template>('/templates', { method: 'POST', json: { name, text } }),
    onSuccess: (t) => {
      toast.success(`Template "${t.name}" disimpan.`)
      setName('')
      void queryClient.invalidateQueries({ queryKey: queryKeys.templates })
    },
    onError: (err) => toast.error(err.message),
  })

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
          <BookText aria-hidden /> Template
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-3 p-3">
        <p className="text-muted-foreground text-[11px] tracking-wide uppercase">
          Sisipkan template
        </p>
        {templates.isPending ? (
          <p className="text-muted-foreground text-[13px]">Memuat…</p>
        ) : !templates.data?.length ? (
          <p className="text-muted-foreground text-[13px]">
            Belum ada template. Simpan hashtag atau penutup caption yang sering dipakai di bawah.
          </p>
        ) : (
          <ul className="-mx-1 max-h-56 space-y-0.5 overflow-y-auto">
            {templates.data.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className="hover:bg-accent w-full rounded-md px-2 py-1.5 text-left"
                  onClick={() => {
                    onInsert(t.text)
                    setOpen(false)
                  }}
                >
                  <span className="block text-[13px] font-medium">{t.name}</span>
                  <span className="text-muted-foreground block truncate text-[12px]">{t.text}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex gap-2 border-t pt-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim() && text.trim()) save.mutate()
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="Nama, mis. Hashtag parfum"
            aria-label="Nama template baru"
            className="h-8 text-[13px]"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={!name.trim() || !text.trim() || save.isPending}
            title={text.trim() ? undefined : 'Tulis caption dulu, lalu simpan sebagai template'}
          >
            Simpan
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}
