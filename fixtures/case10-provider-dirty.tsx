import { ErrorMessage, FormProvider, useForm, useFormContext } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const articleSchema = z.object({
  title: z.string().min(1, 'Title required'),
  summary: z.string().min(1, 'Summary required'),
})

function NestedSummaryField() {
  // Standard RHF v8 useFormContext inside a child component — zero custom runtime!
  const { register, control } = useFormContext<z.input<typeof articleSchema>>()
  return (
    <div>
      <input aria-label="Summary" {...register('summary')} />
      <ErrorMessage control={control} name="summary" as="p" />
    </div>
  )
}

export function ArticleEditorForm({
  save,
  onRender,
}: {
  save: (data: z.output<typeof articleSchema>) => void
  onRender?: () => void
}) {
  onRender?.()
  const {
    fields: { title },
    submit,
    state,
    ...methods
  } = useForm({
    schema: articleSchema,
    defaultValues: { title: '', summary: '' },
    onSubmit: save,
  })

  return (
    <FormProvider {...methods}>
      <form onSubmit={submit} noValidate>
        <input aria-label="Title" field={title} />
        <ErrorMessage field={title} as="p" />

        <NestedSummaryField />

        {state.isDirty && <p data-testid="dirty-banner">Unsaved changes</p>}
        <button type="submit">Publish</button>
      </form>
    </FormProvider>
  )
}
