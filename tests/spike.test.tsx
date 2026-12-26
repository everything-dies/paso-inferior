import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { transformSource } from '../src/transform.mjs'
import { EmailForm, NestedDotForm } from '../tmp/compiled/case1-basic'
import { BookingForm } from '../tmp/compiled/case2-controlled'
import { NewsletterForm } from '../tmp/compiled/case3-watch'
import { PassengersForm, TagsForm } from '../tmp/compiled/case4-list'
import { RawRhfV8Form, SignUpForm } from '../tmp/compiled/case5-server-state-parity'
import { CollisionStressTest } from '../tmp/compiled/case6-collisions'

const here = path.dirname(fileURLToPath(import.meta.url))
const compiledDir = path.resolve(here, '../tmp/compiled')

afterEach(() => {
  cleanup()
})

describe('Zero-runtime compiler guarantees', () => {
  it('emits zero @everything-dies/paso-inferior imports across all compiled fixtures', () => {
    const files = fs.readdirSync(compiledDir).filter((f) => f.endsWith('.tsx'))
    expect(files.length).toBe(11)
    for (const file of files) {
      const text = fs.readFileSync(path.join(compiledDir, file), 'utf8')
      expect(text).not.toContain('@everything-dies/paso-inferior')
      expect(text).toMatch(/from ['"]react-hook-form['"]/)
    }
  })

  it('rejects reading .value inside callbacks at build time', () => {
    const bad = `
      import { useForm } from '@everything-dies/paso-inferior'
      export function Bad() {
        const { fields: { email } } = useForm({ defaultValues: { email: '' } })
        return <button onClick={() => console.log(email.value)}>Log</button>
      }
    `
    expect(() => transformSource(bad)).toThrow(/Cannot read "email\.value" inside a nested function/)
  })
})

describe('Case 1: Native inputs, errors, number coercion, dot-access', () => {
  it('validates, submits typed number, and isolates error re-renders', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    const onRender = vi.fn()
    render(<EmailForm save={save} onRender={onRender} />)
    const baseRenders = onRender.mock.calls.length

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Enter a valid email')).toBeTruthy()
    expect(save).not.toHaveBeenCalled()
    // Parent form did NOT re-render when ErrorMessage showed the error!
    expect(onRender).toHaveBeenCalledTimes(baseRenders)

    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    const ageInput = screen.getByLabelText('Age')
    await user.clear(ageInput)
    await user.type(ageInput, '32')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({ email: 'ada@example.com', age: 32 })
    expect(typeof save.mock.calls[0][0].age).toBe('number')
  })

  it('supports nested dot-accessed fields (fields.user.email)', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(<NestedDotForm save={save} />)

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Email is required')).toBeTruthy()

    await user.type(screen.getByLabelText('User Email'), 'grace@example.com')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(save).toHaveBeenCalledWith({ user: { email: 'grace@example.com' } }, expect.anything()))
  })
})

describe('Case 2: Controlled components (useController + Controller)', () => {
  it('mixes native input, reusable DateField, and one-off Controller', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(<BookingForm save={save} />)

    await user.click(screen.getByRole('button', { name: 'Book' }))
    expect(await screen.findByText('Guest is required')).toBeTruthy()
    expect(await screen.findByText('Choose check-in date')).toBeTruthy()

    await user.type(screen.getByLabelText('Guest'), 'Ada Lovelace')
    await user.type(screen.getByLabelText('Check-in'), '2026-12-26')
    await user.type(screen.getByLabelText('Check-out'), '2026-12-30')
    await user.click(screen.getByRole('button', { name: 'Book' }))

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    const payload = save.mock.calls[0][0]
    expect(payload.guest).toBe('Ada Lovelace')
    expect(payload.checkIn).toBeInstanceOf(Date)
    expect(payload.checkOut).toBeInstanceOf(Date)
    expect(payload.checkIn.toISOString().slice(0, 10)).toBe('2026-12-26')
    expect(payload.checkOut.toISOString().slice(0, 10)).toBe('2026-12-30')
  })
})

describe('Case 3: Watching & conditional fields via v8 <Watch>', () => {
  it('updates preview & conditional field with zero parent re-renders and shouldUnregister', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    const onRender = vi.fn()
    render(<NewsletterForm save={save} onRender={onRender} />)
    const baseRenders = onRender.mock.calls.length

    await user.type(screen.getByLabelText('First name'), 'Ada')
    await user.type(screen.getByLabelText('Last name'), 'Lovelace')
    expect(screen.getByTestId('preview').textContent).toBe('Ada Lovelace')
    expect(screen.queryByLabelText('Developer type')).toBeNull()

    await user.click(screen.getByLabelText('Show advanced'))
    const devInput = await screen.findByLabelText('Developer type')
    await user.type(devInput, 'Compiler')

    // Zero additional renders on the parent form!
    expect(onRender).toHaveBeenCalledTimes(baseRenders)

    // Unchecking unmounts and unregisters developerType
    await user.click(screen.getByLabelText('Show advanced'))
    await waitFor(() => expect(screen.queryByLabelText('Developer type')).toBeNull())

    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({
      firstName: 'Ada',
      lastName: 'Lovelace',
      showMore: false,
      developerType: undefined,
    })
  })
})

describe('Case 4: Dynamic object & primitive lists (v8 field.key)', () => {
  it('adds, validates, removes object rows and submits remaining values', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(<PassengersForm save={save} />)

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Name is required')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Add passenger' }))
    await user.type(screen.getByLabelText('Passenger 2'), 'Grace')
    await user.click(screen.getByRole('button', { name: 'Remove 1' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({ passengers: [{ name: 'Grace' }] })
  })

  it('supports RHF v8 flat primitive arrays (tags)', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(<TagsForm save={save} />)

    await user.click(screen.getByRole('button', { name: 'Add tag' }))
    await user.type(screen.getByLabelText('Tag 2'), 'v8')
    await user.click(screen.getByRole('button', { name: 'Save tags' }))

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({ tags: ['react', 'v8'] })
  })
})

describe('Case 5: FormState isolation, server setError, onInvalid, and raw RHF v8 parity', () => {
  it('handles onInvalid, disables button via <FormState>, and shows server setError with zero parent re-renders', async () => {
    const user = userEvent.setup()
    const onInvalid = vi.fn()
    const onRender = vi.fn()
    let resolveApi!: (value: { ok: boolean; message?: string }) => void
    const signUpApi = vi.fn(
      () =>
        new Promise<{ ok: boolean; message?: string }>((resolve) => {
          resolveApi = resolve
        }),
    )

    render(<SignUpForm signUpApi={signUpApi} onInvalid={onInvalid} onRender={onRender} />)
    const baseRenders = onRender.mock.calls.length

    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(await screen.findByText('Invalid email')).toBeTruthy()
    expect(onInvalid).toHaveBeenCalledTimes(1)

    await user.type(screen.getByLabelText('Sign up email'), 'taken@example.com')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))

    const btn = screen.getByRole('button', { name: 'Sign up' }) as HTMLButtonElement
    await waitFor(() => expect(btn.disabled).toBe(true))
    expect(onRender).toHaveBeenCalledTimes(baseRenders)

    resolveApi({ ok: false, message: 'Email already taken' })
    expect(await screen.findByText('Email already taken')).toBeTruthy()
    await waitFor(() => expect(btn.disabled).toBe(false))
    expect(onRender).toHaveBeenCalledTimes(baseRenders)
  })

  it('keeps raw RHF v8 forms in the same file 100% intact', async () => {
    const user = userEvent.setup()
    const save = vi.fn()
    render(<RawRhfV8Form save={save} />)

    await user.click(screen.getByRole('button', { name: 'Save raw' }))
    expect(await screen.findByText('Note is required')).toBeTruthy()

    await user.type(screen.getByLabelText('Raw note'), 'Still works 1:1')
    await user.click(screen.getByRole('button', { name: 'Save raw' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[0][0]).toEqual({ note: 'Still works 1:1' })
  })
})

describe('Case 6: Anti-collision namespacing (2 forms, shadowed names, key/remove/value fields)', () => {
  it('handles two useForm calls, shadowed globals/props, and schema keys named value/key/remove', async () => {
    const user = userEvent.setup()
    const saveBilling = vi.fn()
    const saveShipping = vi.fn()

    render(
      <CollisionStressTest
        control="user-control"
        register="user-register"
        handleSubmit="user-submit"
        saveBilling={saveBilling}
        saveShipping={saveShipping}
      />,
    )

    expect(screen.getByTestId('live-price').textContent).toBe('10')

    const priceInput = screen.getByLabelText('Price value')
    await user.clear(priceInput)
    await user.type(priceInput, '42')
    expect(screen.getByTestId('live-price').textContent).toBe('42')

    const keyInput = screen.getByLabelText('Item key')
    await user.clear(keyInput)
    await user.type(keyInput, 'sku-99')

    await user.click(screen.getByRole('button', { name: 'Save billing' }))
    await waitFor(() => expect(saveBilling).toHaveBeenCalledTimes(1))
    expect(saveBilling.mock.calls[0][0]).toEqual({
      price: { value: 42, currency: 'EUR' },
      items: [{ key: 'sku-99', remove: 'no', value: 'widget' }],
    })

    // Second independent form in the exact same component
    await user.click(screen.getByRole('button', { name: 'Save shipping' }))
    expect(await screen.findByText('City required')).toBeTruthy()
    await user.type(screen.getByLabelText('Shipping city'), 'Berlin')
    await user.click(screen.getByRole('button', { name: 'Save shipping' }))
    await waitFor(() => expect(saveShipping).toHaveBeenCalledTimes(1))
    expect(saveShipping.mock.calls[0][0]).toEqual({ city: 'Berlin' })
  })
})
