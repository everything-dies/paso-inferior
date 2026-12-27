import { ErrorMessage, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email'),
  age: z.number({ error: 'Enter a valid age' }).min(18, 'Must be 18 or older'),
})

type ProfileValues = z.output<typeof profileSchema>

export function SchemaValidationPlain({
  onSave,
}: {
  onSave: (data: ProfileValues) => void
}) {
  const { register, control, handleSubmit } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', email: '', age: 18 },
  })

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate>
      <input aria-label="Name" placeholder="Name" {...register('name')} />
      <ErrorMessage control={control} name="name" as="p" />

      <input aria-label="Email" type="email" placeholder="Email" {...register('email')} />
      <ErrorMessage control={control} name="email" as="p" />

      <input
        aria-label="Age"
        type="number"
        {...register('age', { valueAsNumber: true })}
      />
      <ErrorMessage control={control} name="age" as="p" />

      <button type="submit">Save profile</button>
    </form>
  )
}
