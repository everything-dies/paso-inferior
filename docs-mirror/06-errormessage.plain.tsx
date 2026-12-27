import { ErrorMessage, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const accountSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  code: z
    .string()
    .regex(/^\d+$/, 'Code must contain digits only')
    .max(6, 'Code cannot exceed 6 digits'),
})

export function ErrorMessagePlain({
  onSave,
}: {
  onSave: (data: z.output<typeof accountSchema>) => void
}) {
  const { register, control, handleSubmit } = useForm({
    resolver: zodResolver(accountSchema),
    defaultValues: { username: '', code: '' },
  })

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate>
      <input aria-label="Username" placeholder="Username" {...register('username')} />
      <ErrorMessage control={control} name="username" as="p" />

      <input aria-label="Invite code" placeholder="6-digit code" {...register('code')} />
      <ErrorMessage
        control={control}
        name="code"
        render={({ message }) => <p role="alert">{message}</p>}
      />

      <button type="submit">Verify</button>
    </form>
  )
}
