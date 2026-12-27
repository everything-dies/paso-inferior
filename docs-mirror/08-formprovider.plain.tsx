import { ErrorMessage, FormProvider, useForm, useFormContext } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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

export function FormProviderPlain({
  onSave,
}: {
  onSave: (data: z.output<typeof postSchema>) => void
}) {
  const methods = useForm({
    resolver: zodResolver(postSchema),
    defaultValues: { title: '', summary: '' },
  })

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(onSave)} noValidate>
        <input aria-label="Title" placeholder="Title" {...methods.register('title')} />
        <ErrorMessage control={methods.control} name="title" as="p" />

        <NestedSummary />

        <button type="submit">Publish</button>
      </form>
    </FormProvider>
  )
}
