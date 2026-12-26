import {
  Controller,
  ErrorMessage,
  FieldArray,
  Form,
  FormProvider,
  FormState,
  Watch,
  createFormControl,
  useController,
  useFieldArray,
  useForm,
  useFormContext,
  useFormState,
  useWatch,
} from '@everything-dies/paso-inferior'

type RawV8Values = {
  title: string
  tags: string[]
  nested: { active: boolean }
}

// Standalone form instance outside React (RHF v8 createFormControl)
const standalone = createFormControl<RawV8Values>({
  defaultValues: { title: '', tags: ['a'], nested: { active: false } },
})

function ChildUsingV8Hooks() {
  const ctx = useFormContext<RawV8Values>()
  const title = useWatch({ control: ctx.control, name: 'title' })
  const fs = useFormState({ control: ctx.control })
  const ctrl = useController({ control: ctx.control, name: 'title' })
  const arr = useFieldArray({ control: ctx.control, name: 'tags' })
  void title
  void fs.isDirty
  void ctrl.field.value
  return (
    <div>
      {arr.fields.map((item) => (
        <span key={item.key}>{item.value}</span>
      ))}
    </div>
  )
}

export function FullRHFv8ParityCheck() {
  const methods = useForm<RawV8Values>({
    formControl: standalone.formControl,
    values: { title: 'x', tags: ['a'], nested: { active: true } },
    validate: ({ formValues }) =>
      formValues.title ? {} : { title: { type: 'required', message: 'Req' } },
  })

  // v8-specific methods must all exist and type-check identically
  const errs = methods.getErrors()
  methods.setValues({ title: 'y' })
  methods.resetDefaultValues({ title: 'z', tags: [], nested: { active: false } })
  const unsub = methods.subscribe({
    formState: { values: true },
    callback: () => {},
  })
  void errs
  void unsub

  return (
    <FormProvider {...methods}>
      <Form control={methods.control} onSubmit={() => {}}>
        <input {...methods.register('title')} />
        <ErrorMessage control={methods.control} name="title" as="p" />
        <Watch
          control={methods.control}
          name="title"
          render={(v) => <span>{v}</span>}
        />
        <FormState
          control={methods.control}
          render={({ isSubmitting }) => <button disabled={isSubmitting}>Go</button>}
        />
        <FieldArray
          control={methods.control}
          name="tags"
          render={({ fields }) => (
            <div>
              {fields.map((f) => (
                <span key={f.key}>{f.value}</span>
              ))}
            </div>
          )}
        />
        <Controller
          control={methods.control}
          name="title"
          render={({ field }) => <input value={field.value} onChange={field.onChange} />}
        />
        <ChildUsingV8Hooks />
      </Form>
    </FormProvider>
  )
}
