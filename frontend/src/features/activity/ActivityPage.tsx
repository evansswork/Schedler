import { useQuery } from '@tanstack/react-query'
import { EmptyArt } from '@/components/EmptyArt'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { groupByDay } from '@/features/queue/logic'
import { api } from '@/lib/api'
import type { components } from '@/lib/api-types'
import { timeWIB } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'

type Activity = components['schemas']['ActivityRead']

const URL = /(https?:\/\/\S+)/g

/** Message text with its links clickable (messages are the Telegram ones, as plain text). */
function Linked({ text }: { text: string }) {
  return (
    <>
      {text.split(URL).map((part, i) =>
        i % 2 ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noreferrer"
            className="text-primary break-all underline-offset-2 hover:underline"
          >
            {part.replace(/^https?:\/\//, '')}
          </a>
        ) : (
          part
        ),
      )}
    </>
  )
}

export function ActivityPage() {
  const activity = useQuery({
    queryKey: queryKeys.activity,
    queryFn: () => api<Activity[]>('/activity?limit=200'),
    refetchInterval: 60_000,
  })

  if (activity.isPending)
    return (
      <div aria-busy className="max-w-3xl space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 rounded-xl" />
        ))}
      </div>
    )
  if (activity.isError)
    return (
      <div className="bg-card flex max-w-3xl items-center justify-between gap-3 rounded-xl border px-4 py-6">
        <p className="text-destructive">{activity.error.message}</p>
        <Button variant="outline" size="lg" onClick={() => void activity.refetch()}>
          Coba lagi
        </Button>
      </div>
    )
  if (activity.data.length === 0)
    return (
      <div className="bg-card shadow-card text-muted-foreground flex max-w-3xl flex-col items-center gap-3 rounded-2xl border px-4 py-10 text-center">
        <EmptyArt />
        Belum ada aktivitas. Post yang tayang, gagal atau perlu diurus muncul di sini.
      </div>
    )

  const days = groupByDay(activity.data.map((a) => ({ ...a, scheduled_at: a.at })))
  return (
    <div className="max-w-3xl space-y-5">
      <p className="text-muted-foreground text-[13px]">
        Semua kabar yang juga dikirim ke Telegram, terbaru di atas.
      </p>
      {days.map((day) => (
        <section key={day.key} aria-labelledby={`act-${day.key}`} className="space-y-2">
          <h2 id={`act-${day.key}`} className="flex items-baseline gap-2 px-1 text-[13px]">
            <span className="font-display text-[17px] font-bold tracking-tight">
              {day.near ?? day.date}
            </span>
            {day.near && <span className="text-muted-foreground">{day.date}</span>}
          </h2>
          <ol className="bg-card shadow-card divide-y overflow-hidden rounded-2xl border">
            {day.items.map((a) => (
              <li key={a.id} className="flex gap-3 px-4 py-3">
                <time
                  dateTime={a.at}
                  className="text-muted-foreground w-11 shrink-0 pt-px text-[13px] tabular-nums"
                >
                  {timeWIB(a.at)}
                </time>
                <p className="min-w-0 text-[13px] leading-5 break-words whitespace-pre-wrap">
                  <Linked text={a.text} />
                </p>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
