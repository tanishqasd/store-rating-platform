import React from 'react';
import ReactDOM from 'react-dom/client';
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  Link,
} from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, home, useAuth } from './auth';
import { Layout } from './components/layout';
import { Loading, ErrorBox } from './components/ui';
import { AuthPage, SettingsPage } from './pages/auth';
import {
  AdminDashboard,
  AdminListing,
  CreateUser,
  CreateStore,
  UserDetails,
} from './pages/admin';
import { StoreDirectory } from './pages/stores';
import { OwnerDashboard, OwnerRatings } from './pages/owner';
import './styles.css';
const client = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 0 },
  },
});
function Guard({ role }: { role?: string }) {
  const { user, loading, error, retry } = useAuth();
  if (loading) return <Loading />;
  if (error) return <ErrorBox error={error} retry={retry} />;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role)
    return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}
function Index() {
  const { user, loading, error, retry } = useAuth();
  if (loading) return <Loading />;
  if (error) return <ErrorBox error={error} retry={retry} />;
  return <Navigate to={user ? home(user.role) : '/login'} replace />;
}
function StatusPage({ unauthorized = false }: { unauthorized?: boolean }) {
  return (
    <main id="main-content" className="status-page">
      <p className="eyebrow">
        {unauthorized ? '403 · ACCESS RESTRICTED' : '404 · PAGE NOT FOUND'}
      </p>
      <h1>
        {unauthorized
          ? 'This page needs a different role.'
          : 'We couldn’t find that page.'}
      </h1>
      <p>
        {unauthorized
          ? 'Your account does not have permission to open this workspace.'
          : 'Check the address or return to your workspace.'}
      </p>
      <Link className="button primary" to="/">
        Go to my workspace
      </Link>
    </main>
  );
}
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <AuthProvider>
          <a className="skip-link" href="#main-content">
            Skip to content
          </a>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/register" element={<AuthPage register />} />
            <Route element={<Guard />}>
              <Route element={<Layout />}>
                <Route path="/settings" element={<SettingsPage />} />
                <Route element={<Guard role="ADMIN" />}>
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route
                    path="/admin/users"
                    element={<AdminListing key="users" kind="users" />}
                  />
                  <Route path="/admin/users/new" element={<CreateUser />} />
                  <Route path="/admin/users/:id" element={<UserDetails />} />
                  <Route
                    path="/admin/stores"
                    element={<AdminListing key="stores" kind="stores" />}
                  />
                  <Route path="/admin/stores/new" element={<CreateStore />} />
                </Route>
                <Route element={<Guard role="USER" />}>
                  <Route path="/stores" element={<StoreDirectory />} />
                </Route>
                <Route element={<Guard role="STORE_OWNER" />}>
                  <Route path="/owner" element={<OwnerDashboard />} />
                  <Route path="/owner/ratings" element={<OwnerRatings />} />
                </Route>
              </Route>
            </Route>
            <Route path="/unauthorized" element={<StatusPage unauthorized />} />
            <Route path="*" element={<StatusPage />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
