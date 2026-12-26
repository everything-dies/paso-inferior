import { useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const newsletterSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  showMore: z.boolean(),
  developerType: z.string().optional(),
})

export function NewsletterForm({
  save,
  onRender,
}: {
  save: (data: z.output<typeof newsletterSchema>) => void
  onRender?: () => void
}) {
  onRender?.()
  const {
    fields: { firstName, lastName, showMore, developerType },
    submit,
  } = useForm({
    schema: newsletterSchema,
    defaultValues: { firstName: '', lastName: '', showMore: false, developerType: '' },
    onSubmit: save,
  })

  return (
    <form onSubmit={submit} noValidate>
      <input aria-label="First name" field={firstName} />
      <input aria-label="Last name" field={lastName} />
      <p data-testid="preview">{`${firstName.value} ${lastName.value}`.trim()}</p>

      <label>
        <input aria-label="Show advanced" type="checkbox" field={showMore} />
        Show Advanced Field
      </label>

      {showMore.value && (
        <input aria-label="Developer type" field={developerType} shouldUnregister />
      )}

      <button type="submit">Submit</button>
    </form>
  )
}
