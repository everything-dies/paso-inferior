import { Form, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

function CustomDateInput({
  label,
  selected,
  onChange,
  onBlur,
}: {
  label: string
  selected: string
  onChange: (next: string) => void
  onBlur?: () => void
}) {
  return (
    <input
      aria-label={label}
      value={selected}
      onBlur={onBlur}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

const bookingSchema = z.object({
  email: z.string().email('Enter a valid email'),
  checkIn: z.string().min(1, 'Pick a date'),
  guests: z.array(z.object({ name: z.string().min(1, 'Guest name required') })),
})

export function ConciseBookingForm({
  onSave,
}: {
  onSave: (data: z.output<typeof bookingSchema>) => void
}) {
  const f = useForm(bookingSchema, {
    defaultValues: { email: '', checkIn: '', guests: [{ name: '' }] },
    onSubmit: onSave,
  })

  return (
    <form bind={f}>
      <input aria-label="Email" bind={f.email} aria-invalid={!!f.email.error} />
      {f.email.error && <p>{f.email.error}</p>}

      <f.checkIn as={CustomDateInput} valueProp="selected" label="Check-in" />
      {f.checkIn.error && <p>{f.checkIn.error}</p>}

      {f.guests.map((row, i) => (
        <div key={row.key}>
          <input aria-label={`Guest ${i + 1}`} bind={row.name} />
          {row.name.error && <p>{row.name.error}</p>}
          <button type="button" onClick={row.remove}>
            Remove {i + 1}
          </button>
        </div>
      ))}
      <button type="button" onClick={() => f.guests.append({ name: '' })}>
        Add guest
      </button>

      <button
        type="button"
        onClick={() => f.setError(f.email, { message: 'Server rejected email' })}
      >
        Force server error
      </button>
      <button type="button" onClick={() => f.reset()}>
        Reset
      </button>

      <button type="submit" disabled={f.isSubmitting}>
        {f.isSubmitting ? 'Saving...' : 'Book'}
      </button>
    </form>
  )
}

const quickSchema = z.object({
  handle: z.string().min(2, 'Handle too short'),
})

export function ZeroHookForm({
  onSave,
}: {
  onSave: (data: z.output<typeof quickSchema>) => void
}) {
  return (
    <Form schema={quickSchema} defaultValues={{ handle: '' }} onSubmit={onSave}>
      {(f) => (
        <>
          <input aria-label="Handle" bind={f.handle} />
          {f.handle.error && <p>{f.handle.error}</p>}
          <button type="submit">Claim</button>
        </>
      )}
    </Form>
  )
}
