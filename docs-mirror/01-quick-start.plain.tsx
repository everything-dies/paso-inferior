import { ErrorMessage, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
})

type FormValues = z.output<typeof schema>

export function QuickStartPlain({
  onSave,
}: {
  onSave: (data: FormValues) => void
}) {
  const { register, control, handleSubmit } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  })

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate>
      <label htmlFor="qs-plain-email">Email</label>
      <input id="qs-plain-email" type="email" {...register('email')} />
      <ErrorMessage control={control} name="email" as="p" />

      <button type="submit">Submit</button>
    </form>
  )
}
