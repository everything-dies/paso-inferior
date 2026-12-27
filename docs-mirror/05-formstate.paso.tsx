import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const newsletterSchema = z.object({
  email: z.string().email('Enter a valid email'),
})

export function FormStatePaso({
  onSave,
}: {
  onSave: (data: z.output<typeof newsletterSchema>) => void | Promise<void>
}) {
  const {
    fields: { email },
    submit,
    state,
  } = useForm({
    schema: newsletterSchema,
    defaultValues: { email: '' },
    onSubmit: onSave,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="Email" type="email" placeholder="you@example.com" field={email} />
      <ErrorMessage field={email} as="p" />

      {state.isDirty && <p>Unsaved changes</p>}

      <button type="submit" disabled={state.isSubmitting}>
        {state.isSubmitting ? 'Saving...' : 'Subscribe'}
      </button>
    </form>
  )
}
