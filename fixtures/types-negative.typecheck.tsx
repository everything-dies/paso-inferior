import { useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'
import { DateField } from './case2-controlled'

const schema = z.object({
  email: z.string(),
  count: z.coerce.number(),
  passengers: z.array(z.object({ name: z.string() })),
})

export function NegativeTypeTests() {
  const { fields, submit, setValue } = useForm({
    schema,
    onSubmit: (data) => {
      // Output type of z.coerce.number() is `number`, NOT `string`
      const n: number = data.count
      // @ts-expect-error output count is number, not string
      const s: string = data.count
      void n
      void s
    },
  })

  // @ts-expect-error typo in field name
  const badField = fields.emial
  void badField

  // @ts-expect-error number is not assignable to string field
  setValue(fields.email, 123)

  // @ts-expect-error append checks item shape
  fields.passengers.append({ wrongKey: 42 })

  return (
    <form onSubmit={submit}>
      {/* @ts-expect-error string field cannot be passed to DateField expecting Date | null */}
      <DateField field={fields.email} label="Wrong type" />
    </form>
  )
}
