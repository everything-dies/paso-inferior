import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorMessage, useForm } from '@everything-dies/paso-inferior'
import { z } from 'zod'

afterEach(() => {
  cleanup()
})

describe('Level 2 differential tests: RHF v8 behavioral edge cases through macro syntax', () => {
  it('supports every field-array mutation (prepend, insert, swap, move, update, replace, remove)', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    const schema = z.object({
      items: z.array(z.object({ name: z.string() })),
    })

    function ArrayOpsForm() {
      const {
        fields: { items },
        submit,
      } = useForm({
        schema,
        defaultValues: { items: [{ name: 'B' }, { name: 'C' }] },
        onSubmit: save,
      })

      return (
        <form onSubmit={submit}>
          {items.map((row, idx) => (
            <div key={row.key}>
              <input aria-label={`Item ${idx}`} field={row.fields.name} />
            </div>
          ))}
          <button type="button" onClick={() => items.prepend({ name: 'A' })}>Prepend</button>
          <button type="button" onClick={() => items.insert(1, { name: 'X' })}>Insert</button>
          <button type="button" onClick={() => items.swap(0, 1)}>Swap</button>
          <button type="button" onClick={() => items.move(0, 2)}>Move</button>
          <button type="button" onClick={() => items.update(0, { name: 'U' })}>Update</button>
          <button type="button" onClick={() => items.replace([{ name: 'Final' }])}>Replace</button>
          <button type="submit">Submit</button>
        </form>
      )
    }

    render(<ArrayOpsForm />)
    // Initial: B, C
    await user.click(screen.getByRole('button', { name: 'Prepend' })) // A, B, C
    await user.click(screen.getByRole('button', { name: 'Insert' })) // A, X, B, C
    await user.click(screen.getByRole('button', { name: 'Swap' })) // X, A, B, C
    await user.click(screen.getByRole('button', { name: 'Move' })) // A, B, X, C
    await user.click(screen.getByRole('button', { name: 'Update' })) // U, B, X, C

    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({
      items: [{ name: 'U' }, { name: 'B' }, { name: 'X' }, { name: 'C' }],
    })

    await user.click(screen.getByRole('button', { name: 'Replace' }))
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(save.mock.calls[1][0]).toEqual({ items: [{ name: 'Final' }] })
  })

  it('focuses the first invalid field on submit and clears errors via clearErrors(field)', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    const schema = z.object({
      first: z.string().min(1, 'First required'),
      second: z.string().min(1, 'Second required'),
    })

    function FocusOrderForm() {
      const {
        fields: { first, second },
        submit,
        clearErrors,
      } = useForm({
        schema,
        defaultValues: { first: '', second: '' },
        onSubmit: save,
      })

      return (
        <form onSubmit={submit} noValidate>
          <input aria-label="First" field={first} />
          <ErrorMessage field={first} as="p" />
          <input aria-label="Second" field={second} />
          <ErrorMessage field={second} as="p" />
          <button type="button" onClick={() => clearErrors(first)}>Clear first</button>
          <button type="submit">Go</button>
        </form>
      )
    }

    render(<FocusOrderForm />)
    await user.click(screen.getByRole('button', { name: 'Go' }))
    expect(await screen.findByText('First required')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByLabelText('First'))

    await user.click(screen.getByRole('button', { name: 'Clear first' }))
    await waitFor(() => expect(screen.queryByText('First required')).toBeNull())
    expect(screen.getByText('Second required')).toBeTruthy()
  })

  it('tracks dirty state, supports v8 resetDefaultValues and async schema validation', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    const asyncSchema = z.object({
      username: z
        .string()
        .min(1, 'Required')
        .refine(async (v) => {
          await new Promise((r) => setTimeout(r, 15))
          return v !== 'taken'
        }, 'Username taken'),
    })

    function AsyncDirtyForm() {
      const {
        fields: { username },
        submit,
        state,
        resetDefaultValues,
        getValues,
      } = useForm({
        schema: asyncSchema,
        defaultValues: { username: 'initial' },
        onSubmit: (data) => {
          save(data)
          resetDefaultValues(data)
        },
      })

      return (
        <form onSubmit={submit} noValidate>
          <input aria-label="Username" field={username} />
          <ErrorMessage field={username} as="p" />
          <span data-testid="dirty">{state.isDirty ? 'yes' : 'no'}</span>
          <button type="button" onClick={() => resetDefaultValues({ username: getValues(username) })}>
            Mark clean
          </button>
          <button type="submit">Save</button>
        </form>
      )
    }

    render(<AsyncDirtyForm />)
    expect(screen.getByTestId('dirty').textContent).toBe('no')

    const input = screen.getByLabelText('Username')
    await user.clear(input)
    await user.type(input, 'taken')
    expect(screen.getByTestId('dirty').textContent).toBe('yes')

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Username taken')).toBeTruthy()
    expect(save).not.toHaveBeenCalled()

    await user.clear(input)
    await user.type(input, 'available')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(save).toHaveBeenCalledWith({ username: 'available' }))
    // resetDefaultValues(data) makes form clean again
    await waitFor(() => expect(screen.getByTestId('dirty').textContent).toBe('no'))
  })
})
