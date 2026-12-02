import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { registration } from '../../../shared/validation';
import { Average, DataForm, Field, personFields } from './ui';
describe('form interactions', () => {
  it('shows exact inline errors and does not send invalid input', async () => {
    const submit = vi.fn();
    render(
      <DataForm
        schema={registration}
        fields={personFields}
        submitLabel="Register"
        onSubmit={submit}
      />,
    );
    await userEvent.click(screen.getByText('Register'));
    expect(
      await screen.findByText('Name must contain at least 20 characters.'),
    ).toBeVisible();
    expect(screen.getByText('Address is required.')).toBeVisible();
    expect(submit).not.toHaveBeenCalled();
  });
  it('normalizes valid input and blocks duplicate submissions', async () => {
    let resolve: () => void = () => {};
    const submit = vi.fn(
      () =>
        new Promise<void>((r) => {
          resolve = r;
        }),
    );
    render(
      <DataForm
        schema={registration}
        fields={personFields}
        submitLabel="Register"
        onSubmit={submit}
      />,
    );
    await userEvent.type(screen.getByLabelText('Full name'), 'A'.repeat(20));
    await userEvent.type(
      screen.getByLabelText('Email address'),
      'UPPER@example.com',
    );
    await userEvent.type(screen.getByLabelText('Address'), 'Pune');
    await userEvent.type(screen.getByLabelText('Password'), 'AAAAAAA!');
    await userEvent.dblClick(screen.getByText('Register'));
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0]).toEqual([
      {
        name: 'A'.repeat(20),
        email: 'upper@example.com',
        address: 'Pune',
        password: 'AAAAAAA!',
      },
    ]);
    expect(screen.getByText('Saving…')).toBeDisabled();
    resolve();
    await waitFor(() => expect(screen.getByText('Register')).toBeEnabled());
  });
  it('reveals and hides passwords', async () => {
    render(
      <Field
        field={{ name: 'password', label: 'Password', type: 'password' }}
      />,
    );
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'type',
      'password',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Show password' }),
    );
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    await userEvent.click(
      screen.getByRole('button', { name: 'Hide password' }),
    );
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'type',
      'password',
    );
  });
  it('renders untrusted text safely', () => {
    render(
      <Field field={{ name: 'name', label: '<script>alert(1)</script>' }} />,
    );
    expect(document.querySelector('script')).toBeNull();
    expect(screen.getByText('<script>alert(1)</script>')).toBeVisible();
  });
  it('keeps unrated stores distinct from zero', () => {
    render(<Average value={null} />);
    expect(screen.getByText('Not yet rated')).toBeVisible();
  });
  it('renders request failures and enables retry submission', async () => {
    const submit = vi.fn().mockRejectedValue(new Error('Network unavailable'));
    render(
      <DataForm
        schema={registration.pick({ email: true })}
        fields={[{ name: 'email', label: 'Email' }]}
        onSubmit={submit}
        submitLabel="Save"
      />,
    );
    await userEvent.type(screen.getByLabelText('Email'), 'a@example.com');
    await userEvent.click(screen.getByText('Save'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Network unavailable',
    );
    expect(screen.getByText('Save')).toBeEnabled();
  });
});
