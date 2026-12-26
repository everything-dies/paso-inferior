import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const tripSchema = z.object({
  nickname: z.string(),
  greeting: z.string(),
  passengers: z.array(
    z.object({
      name: z.string().min(1, 'Passenger name required'),
      bags: z.array(
        z.object({
          label: z.string().min(1, 'Bag label required'),
        }),
      ),
    }),
  ),
})

export function TripManifestForm({
  save,
  onRender,
}: {
  save: (data: z.output<typeof tripSchema>) => void
  onRender?: () => void
}) {
  onRender?.()
  const {
    fields: { nickname, greeting, passengers },
    submit,
  } = useForm({
    schema: tripSchema,
    defaultValues: {
      nickname: '',
      greeting: '',
      passengers: [{ name: 'Ada', bags: [{ label: 'Carry-on' }] }],
    },
    onSubmit: save,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="Nickname" field={nickname} />
      <input
        aria-label="Greeting"
        placeholder={`Hello ${nickname.value || 'guest'}`}
        field={greeting}
      />

      {passengers.map((passenger, pIndex) => (
        <div key={passenger.key}>
          <input aria-label={`Passenger ${pIndex + 1}`} field={passenger.fields.name} />
          <ErrorMessage field={passenger.fields.name} as="p" />

          {passenger.fields.bags.map((bag, bIndex) => (
            <div key={bag.key}>
              <input
                aria-label={`Passenger ${pIndex + 1} Bag ${bIndex + 1}`}
                field={bag.fields.label}
              />
              <ErrorMessage field={bag.fields.label} as="p" />
              <button type="button" onClick={bag.remove}>
                Remove P{pIndex + 1}B{bIndex + 1}
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() => passenger.fields.bags.append({ label: '' })}
          >
            Add bag P{pIndex + 1}
          </button>
          <button type="button" onClick={passenger.remove}>
            Remove P{pIndex + 1}
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={() => passengers.append({ name: '', bags: [] })}
      >
        Add passenger
      </button>
      <button type="submit">Save manifest</button>
    </form>
  )
}
