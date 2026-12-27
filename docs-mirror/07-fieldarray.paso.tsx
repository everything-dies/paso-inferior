import { useForm } from '@everything-dies/paso-inferior'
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
  const f = useForm(checklistSchema, {
    defaultValues: { tasks: [{ title: '' }] },
    onSubmit: onSave,
  })

  return (
    <form bind={f}>
      {f.tasks.map((row, index) => (
        <div key={row.key}>
          <input
            aria-label={`Task ${index + 1}`}
            placeholder={`Task ${index + 1}`}
            bind={row.title}
          />
          {row.title.error && <p>{row.title.error}</p>}
          <button type="button" onClick={row.remove}>
            Remove {index + 1}
          </button>
        </div>
      ))}
      <button type="button" onClick={() => f.tasks.append({ title: '' })}>
        Add task
      </button>

      <button type="submit">Save checklist</button>
    </form>
  )
}
