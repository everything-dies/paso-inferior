import { ErrorMessage, useForm, Watch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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

export function WatchPlain({
  onSave,
}: {
  onSave: (data: z.output<typeof watchSchema>) => void
}) {
  const { register, control, handleSubmit } = useForm({
    resolver: zodResolver(watchSchema),
    defaultValues: { hasPhone: false, phone: '' },
  })

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate>
      <label>
        <input type="checkbox" {...register('hasPhone')} /> Include phone number
      </label>

      <Watch
        control={control}
        name="hasPhone"
        render={(hasPhone) =>
          hasPhone ? (
            <div>
              <input
                aria-label="Phone"
                placeholder="+1 555 0100"
                {...register('phone', { shouldUnregister: true })}
              />
              <ErrorMessage control={control} name="phone" as="p" />
            </div>
          ) : null
        }
      />

      <Watch
        control={control}
        name="phone"
        render={(phone) => <p>Preview: {phone || '(none)'}</p>}
      />

      <button type="submit">Save</button>
    </form>
  )
}
