import { useForm } from '@everything-dies/paso-inferior'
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
  const f = useForm(watchSchema, {
    defaultValues: { hasPhone: false, phone: '' },
    onSubmit: onSave,
  })

  return (
    <form bind={f}>
      <label>
        <input type="checkbox" bind={f.hasPhone} /> Include phone number
      </label>

      {f.hasPhone.value && (
        <div>
          <input aria-label="Phone" placeholder="+1 555 0100" bind={f.phone} shouldUnregister />
          {f.phone.error && <p>{f.phone.error}</p>}
        </div>
      )}

      <p>Preview: {f.phone.value || '(none)'}</p>

      <button type="submit">Save</button>
    </form>
  )
}
