import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

// Intentionally shadow RHF component & helper names in module scope
const Watch = 'user-watch-const'
const FormState = 'user-form-state-const'
const standardSchemaResolver = 'user-resolver-const'

const billingSchema = z.object({
  price: z.object({
    value: z.number().min(1, 'Price required'),
    currency: z.string(),
  }),
  items: z.array(
    z.object({
      key: z.string().min(1, 'Key required'),
      remove: z.string(),
      value: z.string(),
    }),
  ),
})

const shippingSchema = z.object({
  city: z.string().min(1, 'City required'),
})

// Single component with:
// 1. Two independent useForm() calls
// 2. Local variables/props shadowing register, control, handleSubmit
// 3. Schema fields literally named `value`, `key`, and `remove`
export function CollisionStressTest({
  control,
  register,
  handleSubmit,
  saveBilling,
  saveShipping,
}: {
  control?: string
  register?: string
  handleSubmit?: string
  saveBilling: (data: z.output<typeof billingSchema>) => void
  saveShipping: (data: z.output<typeof shippingSchema>) => void
}) {
  // Keep shadowed variables alive so nothing is dead-code-eliminated
  const shadows = [Watch, FormState, standardSchemaResolver, control, register, handleSubmit]
  void shadows

  const {
    fields: billingFields,
    submit: submitBilling,
    state: billingState,
  } = useForm({
    schema: billingSchema,
    defaultValues: {
      price: { value: 10, currency: 'EUR' },
      items: [{ key: 'sku-1', remove: 'no', value: 'widget' }],
    },
    onSubmit: saveBilling,
  })

  const {
    fields: { city },
    submit: submitShipping,
  } = useForm({
    schema: shippingSchema,
    defaultValues: { city: '' },
    onSubmit: saveShipping,
  })

  return (
    <div>
      <form onSubmit={submitBilling} noValidate>
        <input aria-label="Price value" type="number" field={billingFields.price.value} />
        <ErrorMessage field={billingFields.price.value} as="p" />
        <span data-testid="live-price">{billingFields.price.value.value}</span>

        {billingFields.items.map((row) => (
          <div key={row.key}>
            <input aria-label="Item key" field={row.fields.key} />
            <ErrorMessage field={row.fields.key} as="p" />
            <input aria-label="Item remove flag" field={row.fields.remove} />
            <input aria-label="Item value" field={row.fields.value} />
            <button type="button" onClick={row.remove}>
              Delete item
            </button>
          </div>
        ))}

        <button type="submit" disabled={billingState.isSubmitting}>
          Save billing
        </button>
      </form>

      <form onSubmit={submitShipping} noValidate>
        <input aria-label="Shipping city" field={city} />
        <ErrorMessage field={city} as="p" />
        <button type="submit">Save shipping</button>
      </form>
    </div>
  )
}
