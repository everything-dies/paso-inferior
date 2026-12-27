import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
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
  const {
    fields: { username, code },
    submit,
  } = useForm({
    schema: accountSchema,
    defaultValues: { username: '', code: '' },
    onSubmit: onSave,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="Username" placeholder="Username" field={username} />
      <ErrorMessage field={username} as="p" />

      <input aria-label="Invite code" placeholder="6-digit code" field={code} />
      <ErrorMessage
        field={code}
        render={({ message }) => <p role="alert">{message}</p>}
      />

      <button type="submit">Verify</button>
    </form>
  )
}
