import { useForm } from '@everything-dies/paso-inferior'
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
  const f = useForm(profileSchema, {
    defaultValues: { name: '', email: '', age: 18 },
    onSubmit: onSave,
  })

  return (
    <form bind={f}>
      <input aria-label="Name" placeholder="Name" bind={f.name} />
      {f.name.error && <p>{f.name.error}</p>}

      <input aria-label="Email" type="email" placeholder="Email" bind={f.email} />
      {f.email.error && <p>{f.email.error}</p>}

      <input aria-label="Age" type="number" bind={f.age} />
      {f.age.error && <p>{f.age.error}</p>}

      <button type="submit">Save profile</button>
    </form>
  )
}
