import { ErrorMessage, FormState, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const newsletterSchema = z.object({
  email: z.string().email('Enter a valid email'),
})

export function FormStatePlain({
  onSave,
}: {
  onSave: (data: z.output<typeof newsletterSchema>) => void | Promise<void>
}) {
  const { register, control, handleSubmit } = useForm({
    resolver: zodResolver(newsletterSchema),
    defaultValues: { email: '' },
  })

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate>
      <input aria-label="Email" type="email" placeholder="you@example.com" {...register('email')} />
      <ErrorMessage control={control} name="email" as="p" />

      <FormState
        control={control}
        render={({ isDirty }) => (isDirty ? <p>Unsaved changes</p> : null)}
      />

      <FormState
        control={control}
        render={({ isSubmitting }) => (
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Subscribe'}
          </button>
        )}
      />
    </form>
  )
}
