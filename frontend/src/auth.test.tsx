import React from 'react';
import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './auth';
it('keeps the active session observer connected when logging in and out', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ error: { message: 'Login required' } }), {
      status: 401,
    }),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  function Probe() {
    const { user, loading, setUser } = useAuth();
    return (
      <>
        <span>{loading ? 'loading' : (user?.role ?? 'guest')}</span>
        <button
          onClick={() =>
            setUser({
              id: 'test',
              name: 'Example Administrator Account',
              email: 'a@example.com',
              address: 'Pune',
              role: 'ADMIN',
              createdAt: '',
            })
          }
        >
          Sign in
        </button>
        <button onClick={() => setUser(null)}>Sign out</button>
      </>
    );
  }
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  );
  expect(await screen.findByText('guest')).toBeVisible();
  client.setQueryData(['admin', 'users'], ['private-data']);
  await userEvent.click(screen.getByText('Sign in'));
  expect(await screen.findByText('ADMIN')).toBeVisible();
  expect(client.getQueryData(['admin', 'users'])).toBeUndefined();
  await userEvent.click(screen.getByText('Sign out'));
  expect(await screen.findByText('guest')).toBeVisible();
  client.clear();
  fetch.mockRestore();
});
