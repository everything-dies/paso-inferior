import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const signUpSchema = z.object({
  email: z.string().email('Invalid email'),
})

export function SignUpForm({
  signUpApi,
  onInvalid,
  onRender,
}: {
  signUpApi: (data: z.output<typeof signUpSchema>) => Promise<{ ok: boolean; message?: string }>
  onInvalid?: () => void
  onRender?: () => void
}) {
  onRender?.()
  const {
    fields: { email },
    submit,
    state,
    setError,
  } = useForm({
    schema: signUpSchema,
    defaultValues: { email: '' },
    onSubmit: async (values) => {
      const res = await signUpApi(values)
      if (!res.ok) {
        setError(email, { message: res.message ?? 'Server error' })
      }
    },
    onInvalid: () => onInvalid?.(),
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="Sign up email" field={email} />
      <ErrorMessage field={email} as="p" />
      <button type="submit" disabled={state.isSubmitting}>
        Sign up
      </button>
    </form>
  )
}

// 100% raw RHF v8 form in the exact same file (proves full API parity)
export function RawRhfV8Form({ save }: { save: (data: { note: string }) => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ note: string }>({
    defaultValues: { note: '' },
  })

  return (
    <form onSubmit={handleSubmit(save)}>
      <input aria-label="Raw note" {...register('note', { required: 'Note is required' })} />
      {errors.note && <p>{errors.note.message}</p>}
      <button type="submit">Save raw</button>
    </form>
  )
}
