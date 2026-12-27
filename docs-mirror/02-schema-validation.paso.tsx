import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email'),
  age: z.number({ error: 'Enter a valid age' }).min(18, 'Must be 18 or older'),
})

export function SchemaValidationPaso({
  onSave,
}: {
  onSave: (data: z.output<typeof profileSchema>) => void
}) {
  const {
    fields: { name, email, age },
    submit,
  } = useForm({
    schema: profileSchema,
    defaultValues: { name: '', email: '', age: 18 },
    onSubmit: onSave,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="Name" placeholder="Name" field={name} />
      <ErrorMessage field={name} as="p" />

      <input aria-label="Email" type="email" placeholder="Email" field={email} />
      <ErrorMessage field={email} as="p" />

      <input aria-label="Age" type="number" field={age} />
      <ErrorMessage field={age} as="p" />

      <button type="submit">Save profile</button>
    </form>
  )
}
