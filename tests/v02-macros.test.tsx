import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConciseBookingForm, ZeroHookForm } from '../tmp/compiled/case12-v02-ergonomics'

afterEach(() => cleanup())

describe('v0.2.0 concise ergonomics (flat handle, bind, valueProp, .error, <Form>)', () => {
  it('supports flat handle, aria-invalid={!!f.email.error}, <f.checkIn as={...} valueProp="selected" />, direct row.name, f.setError, and f.reset', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<ConciseBookingForm onSave={onSave} />)

    const emailInput = screen.getByLabelText('Email')
    expect(emailInput.getAttribute('aria-invalid')).toBe('false')

    await user.click(screen.getByRole('button', { name: 'Book' }))
    expect(await screen.findByText('Enter a valid email')).toBeTruthy()
    expect(screen.getByText('Pick a date')).toBeTruthy()
    expect(screen.getByText('Guest name required')).toBeTruthy()
    expect(emailInput.getAttribute('aria-invalid')).toBe('true')

    await user.click(screen.getByRole('button', { name: 'Force server error' }))
    expect(await screen.findByText('Server rejected email')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(screen.queryByText('Server rejected email')).toBeNull())

    await user.type(emailInput, 'ada@example.com')
    await user.type(screen.getByLabelText('Check-in'), '2026-06-01')
    await user.type(screen.getByLabelText('Guest 1'), 'Ada')
    await user.click(screen.getByRole('button', { name: 'Add guest' }))
    await user.type(await screen.findByLabelText('Guest 2'), 'Grace')
    await user.click(screen.getByRole('button', { name: 'Book' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        {
          email: 'ada@example.com',
          checkIn: '2026-06-01',
          guests: [{ name: 'Ada' }, { name: 'Grace' }],
        },
        expect.anything(),
      ),
    )
  })

  it('supports zero-hook <Form schema={...}>{(f) => ...}</Form>', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<ZeroHookForm onSave={onSave} />)

    await user.click(screen.getByRole('button', { name: 'Claim' }))
    expect(await screen.findByText('Handle too short')).toBeTruthy()

    await user.type(screen.getByLabelText('Handle'), 'corrupted')
    await user.click(screen.getByRole('button', { name: 'Claim' }))
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({ handle: 'corrupted' }, expect.anything()),
    )
  })
})
