import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
// Imported DIRECTLY from pre-transform fixtures via live Vite plugin in vitest.config.mjs!
import { SecurityAndPlanForm } from '../fixtures/case7-crossfield-radio'
import { ImperativeActionsForm } from '../fixtures/case8-imperative'
import { OrderTransformForm } from '../fixtures/case9-transforms'
import { ArticleEditorForm } from '../fixtures/case10-provider-dirty'
import { TripManifestForm } from '../fixtures/case11-nested-array-attr-watch'

afterEach(() => {
  cleanup()
})

describe('Case 7 (live Vite plugin): Cross-field deps + radio group ErrorMessage', () => {
  it('validates password match with deps={confirm} and radio group with one ErrorMessage', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(<SecurityAndPlanForm save={save} />)

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('At least 6 characters')).toBeTruthy()
    expect(await screen.findByText('Choose a plan')).toBeTruthy()

    // Select a valid plan first so Zod object-level .refine() runs
    await user.click(screen.getByLabelText('Pro'))
    await user.type(screen.getByLabelText('Password'), 'secret1')
    await user.type(screen.getByLabelText('Confirm password'), 'secret2')
    expect(await screen.findByText('Passwords must match')).toBeTruthy()

    // Editing Password revalidates Confirm via deps={confirm}
    const pwd = screen.getByLabelText('Password')
    await user.clear(pwd)
    await user.type(pwd, 'secret2')
    await waitFor(() => expect(screen.queryByText('Passwords must match')).toBeNull())

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({
      password: 'secret2',
      confirm: 'secret2',
      plan: 'pro',
    })
  })
})

describe('Case 8 (live Vite plugin): Field-for-name imperative RHF methods', () => {
  it('runs setValue, getValues, setFocus, resetField, and trigger with field handles', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    const onInspect = vi.fn()
    render(<ImperativeActionsForm save={save} onInspect={onInspect} />)

    await user.click(screen.getByRole('button', { name: 'Validate all' }))
    expect(await screen.findByText('Name required')).toBeTruthy()
    expect(await screen.findByText('Valid email required')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Autofill' }))
    await user.click(screen.getByRole('button', { name: 'Read email' }))
    expect(onInspect).toHaveBeenCalledWith('ada@example.com')

    await user.click(screen.getByRole('button', { name: 'Focus email' }))
    expect(document.activeElement).toBe(screen.getByLabelText('Email'))

    await user.click(screen.getByRole('button', { name: 'Reset email' }))
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('')

    await user.type(screen.getByLabelText('Email'), 'grace@example.com')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({ name: 'Ada', email: 'grace@example.com' })
  })
})

describe('Case 9 (live Vite plugin): Schema input vs transformed output types', () => {
  it('delivers coerced number and uppercased coupon to onSubmit', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(<OrderTransformForm save={save} />)

    await user.type(screen.getByLabelText('Coupon'), '  save20  ')
    const qty = screen.getByLabelText('Quantity')
    await user.clear(qty)
    await user.type(qty, '3')
    await user.click(screen.getByRole('button', { name: 'Place order' }))

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({ coupon: 'SAVE20', quantity: 3 })
    expect(typeof save.mock.calls[0][0].quantity).toBe('number')
  })
})

describe('Case 10 (live Vite plugin): FormProvider (...methods) + isolated state.isDirty', () => {
  it('shares full RHF methods with child useFormContext and isolates dirty banner renders', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    const onRender = vi.fn()
    render(<ArticleEditorForm save={save} onRender={onRender} />)
    const baseRenders = onRender.mock.calls.length

    expect(screen.queryByTestId('dirty-banner')).toBeNull()

    await user.type(screen.getByLabelText('Title'), 'Zero-runtime macros')
    expect(await screen.findByTestId('dirty-banner')).toBeTruthy()
    // Parent form did NOT re-render when state.isDirty flipped!
    expect(onRender).toHaveBeenCalledTimes(baseRenders)

    await user.click(screen.getByRole('button', { name: 'Publish' }))
    expect(await screen.findByText('Summary required')).toBeTruthy()

    await user.type(screen.getByLabelText('Summary'), 'Compiles directly to RHF v8.')
    await user.click(screen.getByRole('button', { name: 'Publish' }))

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({
      title: 'Zero-runtime macros',
      summary: 'Compiles directly to RHF v8.',
    })
  })
})

describe('Case 11 (live Vite plugin): Nested FieldArray + JSX attribute Watch', () => {
  it('supports nested dynamic bags per passenger and isolated attribute .value watching', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    const onRender = vi.fn()
    render(<TripManifestForm save={save} onRender={onRender} />)
    const baseRenders = onRender.mock.calls.length

    // JSX attribute `.value` updates placeholder with ZERO parent re-renders
    const greetingInput = screen.getByLabelText('Greeting') as HTMLInputElement
    expect(greetingInput.placeholder).toBe('Hello guest')
    await user.type(screen.getByLabelText('Nickname'), 'Ace')
    expect((screen.getByLabelText('Greeting') as HTMLInputElement).placeholder).toBe('Hello Ace')
    expect(onRender).toHaveBeenCalledTimes(baseRenders)

    await user.type(screen.getByLabelText('Greeting'), 'Welcome aboard')

    // Add a second bag to passenger 1 (nested FieldArray)
    await user.click(screen.getByRole('button', { name: 'Add bag P1' }))
    await user.click(screen.getByRole('button', { name: 'Save manifest' }))
    expect(await screen.findByText('Bag label required')).toBeTruthy()

    await user.type(screen.getByLabelText('Passenger 1 Bag 2'), 'Checked')

    // Add passenger 2 + a bag for passenger 2
    await user.click(screen.getByRole('button', { name: 'Add passenger' }))
    await user.type(screen.getByLabelText('Passenger 2'), 'Grace')
    await user.click(screen.getByRole('button', { name: 'Add bag P2' }))
    await user.type(screen.getByLabelText('Passenger 2 Bag 1'), 'Backpack')

    // Remove bag 1 from passenger 1
    await user.click(screen.getByRole('button', { name: 'Remove P1B1' }))

    await user.click(screen.getByRole('button', { name: 'Save manifest' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({
      nickname: 'Ace',
      greeting: 'Welcome aboard',
      passengers: [
        { name: 'Ada', bags: [{ label: 'Checked' }] },
        { name: 'Grace', bags: [{ label: 'Backpack' }] },
      ],
    })
  })
})
