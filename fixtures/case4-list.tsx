import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const passengersSchema = z.object({
  passengers: z.array(
    z.object({
      name: z.string().min(1, 'Name is required'),
    }),
  ),
})

export function PassengersForm({
  save,
}: {
  save: (data: z.output<typeof passengersSchema>) => void
}) {
  const {
    fields: { passengers },
    submit,
  } = useForm({
    schema: passengersSchema,
    defaultValues: { passengers: [{ name: '' }] },
    onSubmit: save,
  })

  return (
    <form onSubmit={submit} noValidate>
      {passengers.map((row, index) => (
        <div key={row.key}>
          <input aria-label={`Passenger ${index + 1}`} field={row.fields.name} />
          <ErrorMessage field={row.fields.name} as="p" />
          <button type="button" onClick={row.remove}>
            Remove {index + 1}
          </button>
        </div>
      ))}
      <button type="button" onClick={() => passengers.append({ name: '' })}>
        Add passenger
      </button>
      <button type="submit">Save</button>
    </form>
  )
}

const tagsSchema = z.object({
  tags: z.array(z.string().min(1, 'Tag required')),
})

export function TagsForm({
  save,
}: {
  save: (data: z.output<typeof tagsSchema>) => void
}) {
  const { fields, submit } = useForm({
    schema: tagsSchema,
    defaultValues: { tags: ['react'] },
    onSubmit: save,
  })

  return (
    <form onSubmit={submit} noValidate>
      {fields.tags.map((row, index) => (
        <div key={row.key}>
          <input aria-label={`Tag ${index + 1}`} field={row.field} />
          <ErrorMessage field={row.field} as="p" />
          <button type="button" onClick={row.remove}>
            Remove tag {index + 1}
          </button>
        </div>
      ))}
      <button type="button" onClick={() => fields.tags.append('')}>
        Add tag
      </button>
      <button type="submit">Save tags</button>
    </form>
  )
}
