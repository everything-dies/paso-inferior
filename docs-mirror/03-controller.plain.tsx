import { Controller, ErrorMessage, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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

export function ControllerPlain({
  onSave,
}: {
  onSave: (data: z.output<typeof ticketSchema>) => void
}) {
  const { register, control, handleSubmit } = useForm({
    resolver: zodResolver(ticketSchema),
    defaultValues: { title: '', priority: 'normal' as Priority },
  })

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate>
      <input aria-label="Title" placeholder="Ticket title" {...register('title')} />
      <ErrorMessage control={control} name="title" as="p" />

      <Controller
        control={control}
        name="priority"
        render={({ field }) => (
          <PriorityPicker
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
          />
        )}
      />

      <button type="submit">Create ticket</button>
    </form>
  )
}
