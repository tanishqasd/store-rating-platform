import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Store, Star, Check } from 'lucide-react';
import {
  login,
  registration,
  passwordChange,
} from '../../../shared/validation';
import { api, send } from '../api';
import { home, useAuth } from '../auth';
import { Brand, DataForm, personFields, PageHeading } from '../components/ui';
import type { User } from '../types';
export function AuthPage({ register = false }: { register?: boolean }) {
  const { user, setUser } = useAuth(),
    navigate = useNavigate();
  if (user) return <Navigate to={home(user.role)} replace />;
  return (
    <div className="auth-page">
      <aside className="auth-story">
        <Brand />
        <div className="story-content">
          <div className="story-symbol">
            <Store size={42} strokeWidth={1.4} />
          </div>
          <p className="eyebrow">YOUR NEIGHBOURHOOD, REVIEWED</p>
          <h1>
            Good stores deserve
            <br />
            to be discovered.
          </h1>
          <p>
            Find your next favourite spot.
            <br />
            Share a rating that helps someone else.
          </p>
          <div className="story-rule" />
          <div className="story-note">
            <Star size={18} />
            Simple ratings. Useful perspectives.
          </div>
        </div>
        <span className="story-footer">Built around everyday experiences.</span>
      </aside>
      <main id="main-content" className="auth-main">
        <div className="auth-mobile-brand">
          <Brand />
        </div>
        <div className="auth-form">
          <p className="eyebrow">
            {register ? 'JOIN STORERATE' : 'WELCOME TO STORERATE'}
          </p>
          <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
          <p className="auth-description">
            {register
              ? 'A better local experience starts with your perspective.'
              : 'Log in to your StoreRate workspace.'}
          </p>
          <DataForm
            schema={register ? registration : login}
            fields={
              register
                ? personFields
                : [
                    {
                      name: 'email',
                      label: 'Email address',
                      type: 'email',
                      autoComplete: 'email',
                    },
                    {
                      name: 'password',
                      label: 'Password',
                      type: 'password',
                      autoComplete: 'current-password',
                    },
                  ]
            }
            submitLabel={register ? 'Create account' : 'Log in'}
            onSubmit={async (data) => {
              if (register) {
                await api('/auth/register', send('POST', data));
                navigate('/login?registered=1');
              } else {
                const result = await api<{ data: User }>(
                  '/auth/login',
                  send('POST', data),
                );
                setUser(result.data);
                navigate(home(result.data.role));
              }
            }}
          />
          {!register &&
            new URLSearchParams(location.search).has('registered') && (
              <p role="status" className="success">
                <Check size={17} />
                Account created. You can now log in.
              </p>
            )}
          {!register &&
            new URLSearchParams(location.search).has('passwordChanged') && (
              <p role="status" className="success">
                <Check size={17} />
                Password changed. Please log in again.
              </p>
            )}
          <p className="auth-switch">
            {register ? 'Already have an account?' : 'New to StoreRate?'}{' '}
            <Link to={register ? '/login' : '/register'}>
              {register ? 'Log in' : 'Create an account'}
            </Link>
          </p>
          <p className="auth-footnote">
            One login for members, store owners and administrators.
          </p>
        </div>
      </main>
    </div>
  );
}
export function SettingsPage() {
  const { setUser } = useAuth(),
    navigate = useNavigate();
  return (
    <>
      <PageHeading
        title="Password settings"
        description="Keep your account secure with a strong password."
      />
      <section className="panel narrow">
        <h2>Change password</h2>
        <p className="muted">
          Changing your password logs out every active session, including this
          one.
        </p>
        <DataForm
          schema={passwordChange}
          fields={[
            {
              name: 'currentPassword',
              label: 'Current password',
              type: 'password',
              autoComplete: 'current-password',
            },
            {
              name: 'newPassword',
              label: 'New password',
              type: 'password',
              autoComplete: 'new-password',
              hint: '8–16 characters, one uppercase letter and one special character.',
            },
          ]}
          submitLabel="Update password"
          onSubmit={async (data) => {
            await api('/auth/password', send('PATCH', data));
            setUser(null);
            navigate('/login?passwordChanged=1');
          }}
        />
        {new URLSearchParams(location.search).has('passwordChanged') && (
          <p>Password changed.</p>
        )}
      </section>
    </>
  );
}
