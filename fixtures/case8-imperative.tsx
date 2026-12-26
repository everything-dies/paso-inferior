import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const profileSchema = z.object({
  name: z.string().min(1, 'Name required'),
  email: z.string().email('Valid email required'),
})

export function ImperativeActionsForm({
  save,
  onInspect,
}: {
  save: (data: z.output<typeof profileSchema>) => void
  onInspect?: (email: string) => void
}) {
  const {
    fields: { name, email },
    submit,
    setValue,
    getValues,
    setFocus,
    resetField,
    trigger,
  } = useForm({
    schema: profileSchema,
    defaultValues: { name: '', email: '' },
    onSubmit: save,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="Name" field={name} />
      <ErrorMessage field={name} as="p" />

      <input aria-label="Email" field={email} />
      <ErrorMessage field={email} as="p" />

      <button
        type="button"
        onClick={() => {
          setValue(name, 'Ada', { shouldValidate: true })
          setValue(email, 'ada@example.com', { shouldValidate: true })
        }}
      >
        Autofill
      </button>
      <button type="button" onClick={() => onInspect?.(getValues(email))}>
        Read email
      </button>
      <button type="button" onClick={() => setFocus(email)}>
        Focus email
      </button>
      <button type="button" onClick={() => resetField(email)}>
        Reset email
      </button>
      <button type="button" onClick={() => void trigger([name, email])}>
        Validate all
      </button>
      <button type="submit">Save</button>
    </form>
  )
}
