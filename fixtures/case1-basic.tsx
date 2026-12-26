import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const emailSchema = z.object({
  email: z.string().email('Enter a valid email'),
  age: z.number({ error: 'Age is required' }).min(18, 'Must be 18+'),
})

export function EmailForm({
  save,
  onRender,
}: {
  save: (data: z.output<typeof emailSchema>) => void
  onRender?: () => void
}) {
  onRender?.()
  const {
    fields: { email, age },
    submit,
  } = useForm({
    schema: emailSchema,
    defaultValues: { email: '', age: 18 },
    onSubmit: save,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="Email" field={email} />
      <ErrorMessage field={email} as="p" />
      <input aria-label="Age" type="number" field={age} />
      <ErrorMessage field={age} as="p" />
      <button type="submit">Save</button>
    </form>
  )
}

const nestedSchema = z.object({
  user: z.object({
    email: z.string().min(1, 'Email is required'),
  }),
})

export function NestedDotForm({
  save,
}: {
  save: (data: z.output<typeof nestedSchema>) => void
}) {
  const { fields, submit } = useForm({
    schema: nestedSchema,
    defaultValues: { user: { email: '' } },
    onSubmit: save,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="User Email" field={fields.user.email} />
      <ErrorMessage field={fields.user.email} as="p" />
      <button type="submit">Save</button>
    </form>
  )
}
