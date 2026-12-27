import { FormProvider, useForm, useFormContext } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const postSchema = z.object({
  title: z.string().min(1, 'Title required'),
  summary: z.string().min(1, 'Summary required'),
})

function NestedSummary() {
  const { register, formState: { errors } } = useFormContext<z.input<typeof postSchema>>()
  return (
    <div>
      <input aria-label="Summary" placeholder="Summary" {...register('summary')} />
      {errors.summary && <p>{errors.summary.message}</p>}
    </div>
  )
}

export function FormProviderPaso({
  onSave,
}: {
  onSave: (data: z.output<typeof postSchema>) => void
}) {
  const f = useForm(postSchema, {
    defaultValues: { title: '', summary: '' },
    onSubmit: onSave,
  })

  return (
    <FormProvider bind={f}>
      <form bind={f}>
        <input aria-label="Title" placeholder="Title" bind={f.title} />
        {f.title.error && <p>{f.title.error}</p>}

        <NestedSummary />

        <button type="submit">Publish</button>
      </form>
    </FormProvider>
  )
}
