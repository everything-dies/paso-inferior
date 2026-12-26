import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const securitySchema = z
  .object({
    password: z.string().min(6, 'At least 6 characters'),
    confirm: z.string(),
    plan: z.enum(['free', 'pro'], { error: 'Choose a plan' }),
  })
  .refine((data) => data.password === data.confirm, {
    message: 'Passwords must match',
    path: ['confirm'],
  })

export function SecurityAndPlanForm({
  save,
}: {
  save: (data: z.output<typeof securitySchema>) => void
}) {
  const {
    fields: { password, confirm, plan },
    submit,
  } = useForm({
    schema: securitySchema,
    mode: 'onChange',
    defaultValues: { password: '', confirm: '' },
    onSubmit: save,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="Password" type="password" field={password} deps={confirm} />
      <ErrorMessage field={password} as="p" />

      <input aria-label="Confirm password" type="password" field={confirm} />
      <ErrorMessage field={confirm} as="p" />

      <fieldset>
        <label>
          <input type="radio" value="free" field={plan} /> Free
        </label>
        <label>
          <input type="radio" value="pro" field={plan} /> Pro
        </label>
        <ErrorMessage field={plan} as="p" />
      </fieldset>

      <button type="submit">Continue</button>
    </form>
  )
}
