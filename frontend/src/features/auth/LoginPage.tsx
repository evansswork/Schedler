import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, setCsrfToken, type Me } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

const schema = z.object({ password: z.string().min(1, 'Isi password dulu.') })
type Values = z.infer<typeof schema>

export function LoginPage() {
  const queryClient = useQueryClient()
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: '' } })
  const login = useMutation({
    mutationFn: (values: Values) => api<Me>('/auth/login', { method: 'POST', json: values }),
    onSuccess: (me) => {
      setCsrfToken(me.csrf_token)
      queryClient.setQueryData(queryKeys.me, me)
    },
  })
  const error = form.formState.errors.password?.message ?? login.error?.message

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden p-4">
      <span
        aria-hidden
        className="bg-sunset-hero absolute -top-40 -left-40 size-[28rem] rounded-full opacity-40 blur-3xl"
      />
      <span
        aria-hidden
        className="bg-sunset-hero absolute -right-32 -bottom-40 size-[24rem] rounded-full opacity-30 blur-3xl"
      />
      <form
        onSubmit={form.handleSubmit((v) => login.mutate(v))}
        className="bg-card/80 shadow-glow-strong relative w-full max-w-sm space-y-6 rounded-3xl border p-7 backdrop-blur-xl"
      >
        <div className="space-y-4">
          <Logo />
          <div className="space-y-1">
            <h1 className="font-display text-3xl font-extrabold tracking-tight">
              <span className="text-sunset">Satu video,</span> semua platform.
            </h1>
            <p className="text-muted-foreground text-[13px]">
              Masuk untuk mengatur jadwal Instagram, YouTube dan TikTok.
            </p>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'password-error' : undefined}
            {...form.register('password')}
          />
          {error && (
            <p id="password-error" role="alert" className="text-destructive text-[13px]">
              {error}
            </p>
          )}
        </div>
        <Button
          type="submit"
          size="lg"
          className="h-11 w-full rounded-xl text-[15px]"
          disabled={login.isPending}
        >
          {login.isPending ? 'Masuk…' : 'Masuk'}
        </Button>
      </form>
    </main>
  )
}
