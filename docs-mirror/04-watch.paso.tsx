import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const watchSchema = z
  .object({
    hasPhone: z.boolean(),
    phone: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.hasPhone && !val.phone?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['phone'],
        message: 'Phone is required',
      })
    }
  })

export function WatchPaso({
  onSave,
}: {
  onSave: (data: z.output<typeof watchSchema>) => void
}) {
  const {
    fields: { hasPhone, phone },
    submit,
  } = useForm({
    schema: watchSchema,
    defaultValues: { hasPhone: false, phone: '' },
    onSubmit: onSave,
  })

  return (
    <form onSubmit={submit} noValidate>
      <label>
        <input type="checkbox" field={hasPhone} /> Include phone number
      </label>

      {hasPhone.value && (
        <div>
          <input
            aria-label="Phone"
            placeholder="+1 555 0100"
            field={phone}
            shouldUnregister
          />
          <ErrorMessage field={phone} as="p" />
        </div>
      )}

      <p>Preview: {phone.value || '(none)'}</p>

      <button type="submit">Save</button>
    </form>
  )
}
