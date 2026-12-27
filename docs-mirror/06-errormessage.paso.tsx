import { useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const accountSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  code: z
    .string()
    .regex(/^\d+$/, 'Code must contain digits only')
    .max(6, 'Code cannot exceed 6 digits'),
})

export function ErrorMessagePaso({
  onSave,
}: {
  onSave: (data: z.output<typeof accountSchema>) => void
}) {
  const f = useForm(accountSchema, {
    defaultValues: { username: '', code: '' },
    onSubmit: onSave,
  })

  return (
    <form bind={f}>
      <input aria-label="Username" placeholder="Username" bind={f.username} />
      {f.username.error && <p>{f.username.error}</p>}

      <input aria-label="Invite code" placeholder="6-digit code" bind={f.code} />
      {f.code.error && <p role="alert">{f.code.error}</p>}

      <button type="submit">Verify</button>
    </form>
  )
}
