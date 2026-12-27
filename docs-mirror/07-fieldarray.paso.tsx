import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const checklistSchema = z.object({
  tasks: z.array(
    z.object({
      title: z.string().min(1, 'Task title required'),
    }),
  ),
})

export function FieldArrayPaso({
  onSave,
}: {
  onSave: (data: z.output<typeof checklistSchema>) => void
}) {
  const {
    fields: { tasks },
    submit,
  } = useForm({
    schema: checklistSchema,
    defaultValues: { tasks: [{ title: '' }] },
    onSubmit: onSave,
  })

  return (
    <form onSubmit={submit} noValidate>
      {tasks.map((row, index) => (
        <div key={row.key}>
          <input
            aria-label={`Task ${index + 1}`}
            placeholder={`Task ${index + 1}`}
            field={row.fields.title}
          />
          <ErrorMessage field={row.fields.title} as="p" />
          <button type="button" onClick={row.remove}>
            Remove {index + 1}
          </button>
        </div>
      ))}
      <button type="button" onClick={() => tasks.append({ title: '' })}>
        Add task
      </button>

      <button type="submit">Save checklist</button>
    </form>
  )
}
