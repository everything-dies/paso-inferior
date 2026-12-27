import { useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

const ticketSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  priority: z.enum(['low', 'normal', 'urgent']),
})

type Priority = z.output<typeof ticketSchema>['priority']

function PriorityPicker({
  value,
  onChange,
  onBlur,
}: {
  value: Priority
  onChange: (next: Priority) => void
  onBlur: () => void
}) {
  return (
    <div role="radiogroup" aria-label="Priority" onBlur={onBlur}>
      {(['low', 'normal', 'urgent'] as const).map((level) => (
        <button
          key={level}
          type="button"
          role="radio"
          aria-checked={value === level}
          onClick={() => onChange(level)}
        >
          {level}
        </button>
      ))}
    </div>
  )
}

export function ControllerPaso({
  onSave,
}: {
  onSave: (data: z.output<typeof ticketSchema>) => void
}) {
  const f = useForm(ticketSchema, {
    defaultValues: { title: '', priority: 'normal' as Priority },
    onSubmit: onSave,
  })

  return (
    <form bind={f}>
      <input aria-label="Title" placeholder="Ticket title" bind={f.title} />
      {f.title.error && <p>{f.title.error}</p>}

      <f.priority as={PriorityPicker} />

      <button type="submit">Create ticket</button>
    </form>
  )
}
