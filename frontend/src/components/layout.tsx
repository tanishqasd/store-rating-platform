import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Store,
  Star,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { Brand, ErrorBox } from './ui';
import { useAuth } from '../auth';
import { api, send } from '../api';
export function Layout() {
  const { user, setUser } = useAuth(),
    navigate = useNavigate();
  const [open, setOpen] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState<Error | null>(null);
  const links =
    user?.role === 'ADMIN'
      ? [
          { to: '/admin', label: 'Overview', icon: LayoutDashboard },
          { to: '/admin/users', label: 'Users', icon: Users },
          { to: '/admin/stores', label: 'Stores', icon: Store },
        ]
      : user?.role === 'STORE_OWNER'
        ? [
            { to: '/owner', label: 'My store', icon: Store },
            { to: '/owner/ratings', label: 'Customer ratings', icon: Star },
          ]
        : [{ to: '/stores', label: 'Store directory', icon: Store }];
  async function logout() {
    setPending(true);
    setError(null);
    try {
      await api('/auth/logout', send('POST', {}));
      setUser(null);
      navigate('/login');
    } catch (e) {
      setError(e as Error);
    } finally {
      setPending(false);
    }
  }
  const role =
    user?.role === 'ADMIN'
      ? 'Administrator'
      : user?.role === 'STORE_OWNER'
        ? 'Store owner'
        : 'Member';
  return (
    <div className="app-layout">
      <header className="mobile-header">
        <Brand />
        <button
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          className="icon-button"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </header>
      <aside className={open ? 'sidebar open' : 'sidebar'}>
        <div className="sidebar-brand">
          <Brand />
        </div>
        <div className="workspace-label">{role} workspace</div>
        <nav aria-label="Main navigation">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end onClick={() => setOpen(false)}>
              <l.icon size={19} />
              {l.label}
            </NavLink>
          ))}
          <NavLink to="/settings" onClick={() => setOpen(false)}>
            <Settings size={19} />
            Password settings
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="identity">
            <span className="avatar">{user?.name[0]}</span>
            <div>
              <strong>{user?.name}</strong>
              <span>{role}</span>
            </div>
          </div>
          <ErrorBox error={error} />
          <button
            disabled={pending}
            className="logout"
            onClick={() => void logout()}
          >
            <LogOut size={17} />
            {pending ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      </aside>
      <div className="main-area">
        <div className="topbar">
          <span>A little feedback goes a long way.</span>
          <span className="workspace-badge">{role}</span>
        </div>
        <main id="main-content">
          <Outlet />
        </main>
        <footer>
          StoreRate <span>Thoughtful ratings. Better local choices.</span>
        </footer>
      </div>
    </div>
  );
}
