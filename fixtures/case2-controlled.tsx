import { Controller, ErrorMessage, useController, useForm, type FieldHandle } from '@everything-dies/paso-inferior'
import { z } from 'zod'

// Simulated third-party date picker with non-standard `selected` prop (like react-datepicker)
function FakeDatePicker({
  label,
  selected,
  onChange,
  onBlur,
}: {
  label: string
  selected: Date | null
  onChange: (date: Date | null) => void
  onBlur?: () => void
}) {
  const formatted =
    selected instanceof Date && !Number.isNaN(selected.getTime())
      ? selected.toISOString().slice(0, 10)
      : ''
  return (
    <input
      aria-label={label}
      type="date"
      value={formatted}
      onBlur={onBlur}
      onChange={(e) => {
        const v = e.target.value
        onChange(v ? new Date(`${v}T00:00:00.000Z`) : null)
      }}
    />
  )
}

// Reusable consumer widget: written once, calls RHF v8 useController(field)
export function DateField({
  field,
  label,
}: {
  field: FieldHandle<Date | null>
  label: string
}) {
  const {
    field: input,
    fieldState: { error },
  } = useController(field)

  return (
    <div>
      <FakeDatePicker
        label={label}
        selected={input.value}
        onChange={input.onChange}
        onBlur={input.onBlur}
      />
      {error && <p role="alert">{error.message}</p>}
    </div>
  )
}

const bookingSchema = z.object({
  guest: z.string().min(1, 'Guest is required'),
  checkIn: z.date({ error: 'Choose check-in date' }).nullable().refine((d): d is Date => d !== null, 'Choose check-in date'),
  checkOut: z.date().nullable(),
})

export function BookingForm({
  save,
}: {
  save: (data: z.output<typeof bookingSchema>) => void
}) {
  const {
    fields: { guest, checkIn, checkOut },
    submit,
  } = useForm({
    schema: bookingSchema,
    defaultValues: { guest: '', checkIn: null, checkOut: null },
    onSubmit: save,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="Guest" field={guest} />
      <ErrorMessage field={guest} as="p" />

      <DateField field={checkIn} label="Check-in" />

      <Controller
        field={checkOut}
        render={({ field }) => (
          <FakeDatePicker
            label="Check-out"
            selected={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
          />
        )}
      />

      <button type="submit">Book</button>
    </form>
  )
}
