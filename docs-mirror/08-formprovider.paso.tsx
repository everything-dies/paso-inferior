import {
  ErrorMessage,
  FormProvider,
  useForm,
  useFormContext,
} from '@everything-dies/paso-inferior'
import { z } from 'zod'

const postSchema = z.object({
  title: z.string().min(1, 'Title required'),
  summary: z.string().min(1, 'Summary required'),
})

function NestedSummary() {
  const { register, control } = useFormContext<z.input<typeof postSchema>>()
  return (
    <div>
      <input aria-label="Summary" placeholder="Summary" {...register('summary')} />
      <ErrorMessage control={control} name="summary" as="p" />
    </div>
  )
}

export function FormProviderPaso({
  onSave,
}: {
  onSave: (data: z.output<typeof postSchema>) => void
}) {
  const {
    fields: { title },
    submit,
    ...methods
  } = useForm({
    schema: postSchema,
    defaultValues: { title: '', summary: '' },
    onSubmit: onSave,
  })

  return (
    <FormProvider {...methods}>
      <form onSubmit={submit} noValidate>
        <input aria-label="Title" placeholder="Title" field={title} />
        <ErrorMessage field={title} as="p" />

        <NestedSummary />

        <button type="submit">Publish</button>
      </form>
    </FormProvider>
  )
}
