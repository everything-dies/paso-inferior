import { useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const newsletterSchema = z.object({
  email: z.string().email('Enter a valid email'),
})

export function FormStatePaso({
  onSave,
}: {
  onSave: (data: z.output<typeof newsletterSchema>) => void | Promise<void>
}) {
  const f = useForm(newsletterSchema, {
    defaultValues: { email: '' },
    onSubmit: onSave,
  })

  return (
    <form bind={f}>
      <input aria-label="Email" type="email" placeholder="you@example.com" bind={f.email} />
      {f.email.error && <p>{f.email.error}</p>}

      {f.isDirty && <p>Unsaved changes</p>}

      <button type="submit" disabled={f.isSubmitting}>
        {f.isSubmitting ? 'Saving...' : 'Subscribe'}
      </button>
    </form>
  )
}
