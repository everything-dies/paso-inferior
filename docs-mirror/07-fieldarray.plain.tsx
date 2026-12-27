import { ErrorMessage, FieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const checklistSchema = z.object({
  tasks: z.array(
    z.object({
      title: z.string().min(1, 'Task title required'),
    }),
  ),
})

export function FieldArrayPlain({
  onSave,
}: {
  onSave: (data: z.output<typeof checklistSchema>) => void
}) {
  const { control, register, handleSubmit } = useForm({
    resolver: zodResolver(checklistSchema),
    defaultValues: { tasks: [{ title: '' }] },
  })

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate>
      <FieldArray
        control={control}
        name="tasks"
        render={({ fields, append, remove }) => (
          <>
            {fields.map((field, index) => (
              <div key={field.key}>
                <input
                  aria-label={`Task ${index + 1}`}
                  placeholder={`Task ${index + 1}`}
                  {...register(`tasks.${index}.title`)}
                />
                <ErrorMessage control={control} name={`tasks.${index}.title`} as="p" />
                <button type="button" onClick={() => remove(index)}>
                  Remove {index + 1}
                </button>
              </div>
            ))}
            <button type="button" onClick={() => append({ title: '' })}>
              Add task
            </button>
          </>
        )}
      />

      <button type="submit">Save checklist</button>
    </form>
  )
}
