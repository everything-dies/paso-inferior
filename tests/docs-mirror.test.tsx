import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { QuickStartPlain } from '../docs-mirror/01-quick-start.plain'
import { QuickStartPaso } from '../tmp/compiled-docs/01-quick-start.paso'
import { SchemaValidationPlain } from '../docs-mirror/02-schema-validation.plain'
import { SchemaValidationPaso } from '../tmp/compiled-docs/02-schema-validation.paso'
import { ControllerPlain } from '../docs-mirror/03-controller.plain'
import { ControllerPaso } from '../tmp/compiled-docs/03-controller.paso'
import { WatchPlain } from '../docs-mirror/04-watch.plain'
import { WatchPaso } from '../tmp/compiled-docs/04-watch.paso'
import { FormStatePlain } from '../docs-mirror/05-formstate.plain'
import { FormStatePaso } from '../tmp/compiled-docs/05-formstate.paso'
import { ErrorMessagePlain } from '../docs-mirror/06-errormessage.plain'
import { ErrorMessagePaso } from '../tmp/compiled-docs/06-errormessage.paso'
import { FieldArrayPlain } from '../docs-mirror/07-fieldarray.plain'
import { FieldArrayPaso } from '../tmp/compiled-docs/07-fieldarray.paso'
import { FormProviderPlain } from '../docs-mirror/08-formprovider.plain'
import { FormProviderPaso } from '../tmp/compiled-docs/08-formprovider.paso'

afterEach(() => cleanup())

describe('RHF v8 docs mirror: head-to-head behavioral parity', () => {
  it.each([
    ['Plain RHF v8', QuickStartPlain],
    ['paso-inferior', QuickStartPaso],
  ])('01 Quick Start (%s)', async (_label, Comp) => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<Comp onSave={onSave} />)

    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(await screen.findByText('Enter a valid email')).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ email: 'ada@example.com' }, expect.anything()))
  })

  it.each([
    ['Plain RHF v8', SchemaValidationPlain],
    ['paso-inferior', SchemaValidationPaso],
  ])('02 Schema Validation (%s)', async (_label, Comp) => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<Comp onSave={onSave} />)

    await user.click(screen.getByRole('button', { name: 'Save profile' }))
    expect(await screen.findByText('Name must be at least 2 characters')).toBeTruthy()
    expect(screen.getByText('Enter a valid email')).toBeTruthy()

    await user.type(screen.getByLabelText('Name'), 'Ada')
    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    const age = screen.getByLabelText('Age')
    await user.clear(age)
    await user.type(age, '36')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        { name: 'Ada', email: 'ada@example.com', age: 36 },
        expect.anything(),
      ),
    )
  })

  it.each([
    ['Plain RHF v8', ControllerPlain],
    ['paso-inferior', ControllerPaso],
  ])('03 Controller (%s)', async (_label, Comp) => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<Comp onSave={onSave} />)

    await user.click(screen.getByRole('button', { name: 'Create ticket' }))
    expect(await screen.findByText('Title is required')).toBeTruthy()

    await user.type(screen.getByLabelText('Title'), 'Fix focus ring')
    await user.click(screen.getByRole('radio', { name: 'urgent' }))
    await user.click(screen.getByRole('button', { name: 'Create ticket' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        { title: 'Fix focus ring', priority: 'urgent' },
        expect.anything(),
      ),
    )
  })

  it.each([
    ['Plain RHF v8', WatchPlain],
    ['paso-inferior', WatchPaso],
  ])('04 Watch (%s)', async (_label, Comp) => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<Comp onSave={onSave} />)

    expect(screen.queryByLabelText('Phone')).toBeNull()
    await user.click(screen.getByRole('checkbox'))
    expect(await screen.findByLabelText('Phone')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Phone is required')).toBeTruthy()

    await user.type(screen.getByLabelText('Phone'), '+1 555 0199')
    expect(screen.getByText('Preview: +1 555 0199')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        { hasPhone: true, phone: '+1 555 0199' },
        expect.anything(),
      ),
    )
  })

  it.each([
    ['Plain RHF v8', FormStatePlain],
    ['paso-inferior', FormStatePaso],
  ])('05 FormState (%s)', async (_label, Comp) => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<Comp onSave={onSave} />)

    expect(screen.queryByText('Unsaved changes')).toBeNull()
    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    expect(await screen.findByText('Unsaved changes')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Subscribe' }))
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({ email: 'ada@example.com' }, expect.anything()),
    )
  })

  it.each([
    ['Plain RHF v8', ErrorMessagePlain],
    ['paso-inferior', ErrorMessagePaso],
  ])('06 ErrorMessage (%s)', async (_label, Comp) => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<Comp onSave={onSave} />)

    await user.type(screen.getByLabelText('Username'), 'ab')
    await user.type(screen.getByLabelText('Invite code'), 'abc')
    await user.click(screen.getByRole('button', { name: 'Verify' }))
    expect(await screen.findByText('Username must be at least 3 characters')).toBeTruthy()
    expect(screen.getByText('Code must contain digits only')).toBeTruthy()

    await user.clear(screen.getByLabelText('Username'))
    await user.type(screen.getByLabelText('Username'), 'ada')
    await user.clear(screen.getByLabelText('Invite code'))
    await user.type(screen.getByLabelText('Invite code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        { username: 'ada', code: '123456' },
        expect.anything(),
      ),
    )
  })

  it.each([
    ['Plain RHF v8', FieldArrayPlain],
    ['paso-inferior', FieldArrayPaso],
  ])('07 FieldArray (%s)', async (_label, Comp) => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<Comp onSave={onSave} />)

    await user.click(screen.getByRole('button', { name: 'Save checklist' }))
    expect(await screen.findByText('Task title required')).toBeTruthy()

    await user.type(screen.getByLabelText('Task 1'), 'Write docs')
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    await user.type(await screen.findByLabelText('Task 2'), 'Ship v8')
    await user.click(screen.getByRole('button', { name: 'Save checklist' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        { tasks: [{ title: 'Write docs' }, { title: 'Ship v8' }] },
        expect.anything(),
      ),
    )
  })

  it.each([
    ['Plain RHF v8', FormProviderPlain],
    ['paso-inferior', FormProviderPaso],
  ])('08 FormProvider (%s)', async (_label, Comp) => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<Comp onSave={onSave} />)

    await user.click(screen.getByRole('button', { name: 'Publish' }))
    expect(await screen.findByText('Title required')).toBeTruthy()
    expect(screen.getByText('Summary required')).toBeTruthy()

    await user.type(screen.getByLabelText('Title'), 'Paso inferior')
    await user.type(screen.getByLabelText('Summary'), 'Zero runtime for RHF v8')
    await user.click(screen.getByRole('button', { name: 'Publish' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        { title: 'Paso inferior', summary: 'Zero runtime for RHF v8' },
        expect.anything(),
      ),
    )
  })
})
