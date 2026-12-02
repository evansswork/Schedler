import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

import { useTemplates, type Template } from './useTemplates'

/** Pengaturan → Template caption: add and delete saved caption blocks. */
export function TemplatesCard() {
  const queryClient = useQueryClient()
  const templates = useTemplates()
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const refresh = () => void queryClient.invalidateQueries({ queryKey: queryKeys.templates })
  const add = useMutation({
    mutationFn: () => api<Template>('/templates', { method: 'POST', json: { name, text } }),
    onSuccess: (t) => {
      toast.success(`Template "${t.name}" disimpan.`)
      setName('')
      setText('')
      refresh()
    },
    onError: (err) => toast.error(err.message),
  })
  const remove = useMutation({
    mutationFn: (t: Template) => api<undefined>(`/templates/${t.id}`, { method: 'DELETE' }),
    onSuccess: (_d, t) => {
      toast.success(`Template "${t.name}" dihapus.`)
      refresh()
    },
    onError: (err) => toast.error(err.message),
  })

  return (
    <section className="bg-card shadow-card space-y-3 rounded-2xl border p-5">
      <div className="space-y-1">
        <h2 className="font-display text-lg font-bold tracking-tight">Template caption</h2>
        <p className="text-muted-foreground text-[13px]">
          Hashtag atau penutup caption yang sering dipakai. Sisipkan lewat tombol Template di
          composer dan saat edit post.
        </p>
      </div>
      {templates.data && templates.data.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {templates.data.map((t) => (
            <li key={t.id} className="flex items-start gap-2 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium">{t.name}</p>
                <p className="text-muted-foreground line-clamp-2 text-[12px] whitespace-pre-wrap">
                  {t.text}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label={`Hapus template ${t.name}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(t)}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim() && text.trim()) add.mutate()
        }}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          placeholder="Nama template, mis. Hashtag parfum"
          aria-label="Nama template"
        />
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2200}
          rows={3}
          placeholder="#parfum #parfumlokal #kokoparfum"
          aria-label="Isi template"
        />
        <Button
          type="submit"
          variant="outline"
          size="lg"
          disabled={!name.trim() || !text.trim() || add.isPending}
        >
          Simpan template
        </Button>
      </form>
    </section>
  )
}
