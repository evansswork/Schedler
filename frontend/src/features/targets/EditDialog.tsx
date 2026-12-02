import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { hashtagCount, IG_MAX_HASHTAGS, YT_TITLE_MAX } from '@/features/composer/logic'
import { TemplatePicker } from '@/features/templates/TemplatePicker'
import { appendBlock } from '@/features/templates/useTemplates'
import { api, type Target } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'

const CAPTION_MAX = 2200

type Props = { target: Target; open: boolean; onOpenChange: (open: boolean) => void }

/** Edit the caption (and YouTube title) of a post that has not gone out yet. */
export function EditDialog({ target, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open && <EditForm target={target} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function EditForm({ target, onDone }: { target: Target; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [caption, setCaption] = useState(target.caption)
  const [title, setTitle] = useState(target.title ?? '')
  const youtube = target.account.platform === 'youtube'
  const tags = hashtagCount(caption)
  const tooMany = target.account.platform === 'ig' && tags > IG_MAX_HASHTAGS
  const save = useMutation({
    mutationFn: () =>
      api<Target>(`/targets/${target.id}`, {
        method: 'PATCH',
        json: { caption, ...(youtube && { title }) },
      }),
    onSuccess: () => {
      onDone()
      toast.success(`Caption post di ${target.account.label} disimpan.`)
    },
    onError: (err) => toast.error(err.message),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.allTargets }),
  })

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (!tooMany) save.mutate()
      }}
    >
      <DialogHeader>
        <DialogTitle>Edit post di {target.account.label}</DialogTitle>
        <DialogDescription>
          {target.status === 'sent_to_buffer'
            ? 'Post ini ditarik dari Buffer, lalu dikirim ulang dengan caption baru dalam 2 menit.'
            : 'Perubahan cuma untuk akun ini.'}
        </DialogDescription>
      </DialogHeader>
      {youtube && (
        <div className="space-y-2">
          <Label htmlFor="edit-title">Judul YouTube</Label>
          <Input
            id="edit-title"
            value={title}
            maxLength={YT_TITLE_MAX}
            placeholder="Kosong = baris pertama caption"
            onChange={(e) => setTitle(e.target.value)}
          />
          <p className="text-muted-foreground text-right text-[12px] tabular-nums">
            {title.length}/{YT_TITLE_MAX}
          </p>
        </div>
      )}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="edit-caption">{youtube ? 'Deskripsi' : 'Caption'}</Label>
          <TemplatePicker text={caption} onInsert={(b) => setCaption(appendBlock(caption, b))} />
        </div>
        <Textarea
          id="edit-caption"
          value={caption}
          maxLength={CAPTION_MAX}
          rows={6}
          onChange={(e) => setCaption(e.target.value)}
          aria-invalid={tooMany}
        />
        <p className="text-muted-foreground flex justify-between text-[12px] tabular-nums">
          <span className={cn(tooMany && 'text-destructive')}>
            {target.account.platform === 'ig' && `${tags}/${IG_MAX_HASHTAGS} hashtag`}
          </span>
          <span>
            {caption.length}/{CAPTION_MAX.toLocaleString('id-ID')}
          </span>
        </p>
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" size="lg">
            Batal
          </Button>
        </DialogClose>
        <Button type="submit" size="lg" disabled={tooMany || save.isPending}>
          {save.isPending ? 'Menyimpan…' : 'Simpan'}
        </Button>
      </DialogFooter>
    </form>
  )
}
