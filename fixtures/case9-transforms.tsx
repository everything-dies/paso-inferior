import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const orderSchema = z.object({
  coupon: z
    .string()
    .trim()
    .transform((s) => s.toUpperCase()),
  quantity: z.coerce.number().int().min(1, 'At least 1'),
})

export function OrderTransformForm({
  save,
}: {
  save: (data: { coupon: string; quantity: number }) => void
}) {
  const {
    fields: { coupon, quantity },
    submit,
  } = useForm({
    schema: orderSchema,
    defaultValues: { coupon: '', quantity: '1' },
    onSubmit: save,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="Coupon" field={coupon} />
      <ErrorMessage field={coupon} as="p" />

      <input aria-label="Quantity" field={quantity} />
      <ErrorMessage field={quantity} as="p" />

      <button type="submit">Place order</button>
    </form>
  )
}
