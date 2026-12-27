import { Form } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
})

export function QuickStartPaso({
  onSave,
}: {
  onSave: (data: z.output<typeof schema>) => void
}) {
  return (
    <Form schema={schema} defaultValues={{ email: '' }} onSubmit={onSave}>
      {(f) => (
        <>
          <label htmlFor="qs-paso-email">Email</label>
          <input id="qs-paso-email" type="email" bind={f.email} />
          {f.email.error && <p>{f.email.error}</p>}
          <button type="submit">Submit</button>
        </>
      )}
    </Form>
  )
}
