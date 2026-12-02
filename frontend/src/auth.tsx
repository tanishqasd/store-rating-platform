import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api';
import type { User } from './types';
const AuthContext = createContext<{
  user: User | null;
  loading: boolean;
  error: Error | null;
  setUser: (user: User | null) => void;
  retry: () => void;
}>(null!);
export const home = (role: string) =>
  role === 'ADMIN' ? '/admin' : role === 'STORE_OWNER' ? '/owner' : '/stores';
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const q = useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      try {
        return (await api<{ data: User }>('/auth/me')).data;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
  const setUser = (user: User | null) => {
    void client.cancelQueries();
    client.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
    client.setQueryData(['session'], user);
  };
  useEffect(() => {
    const handler = () => {
      void client.cancelQueries();
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
      client.setQueryData(['session'], null);
    };
    window.addEventListener('session-expired', handler);
    return () => window.removeEventListener('session-expired', handler);
  }, [client]);
  return (
    <AuthContext.Provider
      value={{
        user: q.data ?? null,
        loading: q.isPending,
        error: q.error,
        setUser,
        retry: () => void q.refetch(),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
