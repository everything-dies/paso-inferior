import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
})

export function QuickStartPaso({
  onSave,
}: {
  onSave: (data: z.output<typeof schema>) => void
}) {
  const {
    fields: { email },
    submit,
  } = useForm({
    schema,
    defaultValues: { email: '' },
    onSubmit: onSave,
  })

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="qs-paso-email">Email</label>
      <input id="qs-paso-email" type="email" field={email} />
      <ErrorMessage field={email} as="p" />

      <button type="submit">Submit</button>
    </form>
  )
}
