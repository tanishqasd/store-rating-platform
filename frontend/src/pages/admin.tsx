import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Users, Store as StoreIcon, Star, Plus } from 'lucide-react';
import { createUser, createStore } from '../../../shared/validation';
import { api, params, send } from '../api';
import type { List, User, Store } from '../types';
import {
  Average,
  DataForm,
  Empty,
  ErrorBox,
  Loading,
  PageHeading,
  Pagination,
  personFields,
  SortHeader,
  type FieldSpec,
} from '../components/ui';
import { Filters, useListState } from '../components/list-controls';
export const roleLabel = (role: string) =>
  role === 'ADMIN'
    ? 'Administrator'
    : role === 'STORE_OWNER'
      ? 'Store owner'
      : 'Normal user';
export function AdminDashboard() {
  const q = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () =>
      api<{ data: { users: number; stores: number; ratings: number } }>(
        '/admin/dashboard',
      ),
  });
  return (
    <>
      <PageHeading
        title="Overview"
        description="A clear view of your StoreRate community."
      />
      <p className="section-kicker">PLATFORM AT A GLANCE</p>
      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : (
        <div className="stats">
          {[
            {
              label: 'Registered users',
              value: q.data.data.users,
              icon: Users,
            },
            {
              label: 'Registered stores',
              value: q.data.data.stores,
              icon: StoreIcon,
            },
            {
              label: 'Submitted ratings',
              value: q.data.data.ratings,
              icon: Star,
            },
          ].map((s) => (
            <div className="stat" key={s.label}>
              <s.icon size={22} />
              <strong>{s.value}</strong>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      )}
      <section className="panel workspace-actions">
        <div>
          <h2>Manage your community</h2>
          <p className="muted">
            Keep store information and accounts organised.
          </p>
        </div>
        <div className="action-row">
          <Link className="button primary" to="/admin/stores/new">
            <Plus size={17} />
            Add a store
          </Link>
          <Link className="button secondary" to="/admin/users/new">
            <Plus size={17} />
            Add a user
          </Link>
        </div>
        <div className="management-links">
          <Link to="/admin/stores">
            <StoreIcon />
            <div>
              <strong>Store management</strong>
              <span>Browse stores and their overall ratings.</span>
            </div>
          </Link>
          <Link to="/admin/users">
            <Users />
            <div>
              <strong>User management</strong>
              <span>Find accounts, roles and store-owner details.</span>
            </div>
          </Link>
        </div>
      </section>
    </>
  );
}
export function AdminListing({ kind }: { kind: 'users' | 'stores' }) {
  const state = useListState(),
    isUsers = kind === 'users';
  const q = useQuery({
    queryKey: ['admin', kind, state.values],
    queryFn: () =>
      api<List<User | Store>>(`/admin/${kind}?${params(state.values)}`),
  });
  const columns = [
    { field: 'name', label: 'Name' },
    { field: 'email', label: 'Email address' },
    { field: 'address', label: 'Address' },
    {
      field: isUsers ? 'role' : 'averageRating',
      label: isUsers ? 'Role' : 'Overall rating',
    },
  ];
  return (
    <>
      <PageHeading
        title={isUsers ? 'User management' : 'Store management'}
        description={
          isUsers
            ? 'Manage accounts and view their assigned roles.'
            : 'All registered stores and the feedback they receive.'
        }
        action={
          <Link className="button primary" to={`/admin/${kind}/new`}>
            <Plus size={17} />
            Add {isUsers ? 'user' : 'store'}
          </Link>
        }
      />
      <div className="panel table-panel">
        <Filters
          fields={[
            { name: 'name', label: 'Name' },
            { name: 'email', label: 'Email' },
            { name: 'address', label: 'Address' },
          ]}
          role={isUsers}
          onApply={state.filter}
        />
        {q.isPending ? (
          <Loading />
        ) : q.error ? (
          <ErrorBox error={q.error} retry={() => void q.refetch()} />
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {columns.map((c) => (
                      <SortHeader
                        key={c.field}
                        {...c}
                        sort={String(state.values.sort)}
                        direction={String(state.values.direction)}
                        onSort={state.sort}
                      />
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {q.data.data.map((row) => (
                    <tr key={row.id}>
                      <td>
                        {isUsers ? (
                          <Link
                            to={`/admin/users/${row.id}`}
                            className="record-link"
                          >
                            {row.name}
                          </Link>
                        ) : (
                          <strong>{row.name}</strong>
                        )}
                      </td>
                      <td>{row.email}</td>
                      <td className="address-cell">{row.address}</td>
                      <td>
                        {'role' in row ? (
                          <span className="role-badge">
                            {roleLabel(row.role)}
                          </span>
                        ) : (
                          <Average value={row.averageRating} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {q.data.data.length === 0 && (
              <Empty>Try changing or clearing the filters.</Empty>
            )}
            <Pagination meta={q.data.meta} onPage={state.page} />
          </>
        )}
      </div>
    </>
  );
}
export function CreateUser() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeading
        title="Add a user"
        description="Create a member, administrator or store-owner account."
      />
      <section className="panel narrow">
        <DataForm
          schema={createUser}
          fields={[
            ...personFields,
            {
              name: 'role',
              label: 'Role',
              options: [
                { value: 'USER', label: 'Normal user' },
                { value: 'STORE_OWNER', label: 'Store owner' },
                { value: 'ADMIN', label: 'Administrator' },
              ],
            },
          ]}
          submitLabel="Create user"
          onSubmit={(data) => api('/admin/users', send('POST', data))}
          onSuccess={() => navigate('/admin/users')}
        />
        <Link className="cancel-link" to="/admin/users">
          Cancel
        </Link>
      </section>
    </>
  );
}
export function CreateStore() {
  const navigate = useNavigate(),
    [mode, setMode] = useState('none'),
    [ownerSearch, setOwnerSearch] = useState('');
  const owners = useQuery({
    queryKey: ['owner-options', ownerSearch],
    queryFn: () =>
      api<List<User>>(
        '/admin/users?' +
          params({ role: 'STORE_OWNER', email: ownerSearch, pageSize: 50 }),
      ),
    enabled: mode === 'existing',
  });
  const base: FieldSpec[] = [
    { name: 'name', label: 'Store name', hint: '20–60 characters.' },
    { name: 'email', label: 'Store email address', type: 'email' },
    {
      name: 'address',
      label: 'Store address',
      type: 'textarea',
      hint: 'Required. Maximum 400 characters.',
    },
  ];
  const ownerFields =
    mode === 'new'
      ? personFields.map((f) => ({
          ...f,
          name: 'owner.' + f.name,
          label: 'Owner ' + f.label.toLowerCase(),
        }))
      : mode === 'existing'
        ? [
            {
              name: 'ownerId',
              label: 'Store owner',
              options: [
                { value: '', label: 'Select an owner' },
                ...(owners.data?.data.map((u) => ({
                  value: u.id,
                  label: `${u.name} (${u.email})`,
                })) ?? []),
              ],
            },
          ]
        : [];
  return (
    <>
      <PageHeading
        title="Add a store"
        description="Register a store and optionally associate its owner."
      />
      <section className="panel narrow">
        <div className="field">
          <label htmlFor="owner-mode">Owner assignment</label>
          <select
            id="owner-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="none">No owner</option>
            <option value="existing">Select an existing owner</option>
            <option value="new">Create an owner with this store</option>
          </select>
          <p className="field-hint">
            An owner can manage one store. New owners and stores are created
            together.
          </p>
        </div>
        {mode === 'existing' && (
          <>
            <div className="field">
              <label htmlFor="owner-search">Find owner by email</label>
              <input
                id="owner-search"
                type="search"
                value={ownerSearch}
                onChange={(e) => setOwnerSearch(e.target.value)}
              />
            </div>
            {owners.isPending && <Loading />}
            <ErrorBox error={owners.error} />
          </>
        )}
        <DataForm
          key={mode}
          schema={createStore}
          fields={[...base, ...ownerFields]}
          submitLabel="Create store"
          transform={(raw) => {
            const data: Record<string, unknown> = {
              name: raw.name,
              email: raw.email,
              address: raw.address,
            };
            if (mode === 'existing') data.ownerId = raw.ownerId;
            if (mode === 'new')
              data.owner = Object.fromEntries(
                personFields.map((f) => [f.name, raw['owner.' + f.name]]),
              );
            return data;
          }}
          onSubmit={(data) => api('/admin/stores', send('POST', data))}
          onSuccess={() => navigate('/admin/stores')}
        />
        <Link className="cancel-link" to="/admin/stores">
          Cancel
        </Link>
      </section>
    </>
  );
}
export function UserDetails() {
  const { id } = useParams();
  const q = useQuery({
    queryKey: ['admin', 'user', id],
    queryFn: () => api<{ data: User }>('/admin/users/' + id),
  });
  return (
    <>
      <PageHeading
        title="User details"
        description="Account information and associated store."
      />
      <Link className="back-link" to="/admin/users">
        Back to users
      </Link>
      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : (
        <section className="panel narrow">
          <span className="role-badge">{roleLabel(q.data.data.role)}</span>
          <h2 className="detail-name">{q.data.data.name}</h2>
          <dl>
            <dt>Email address</dt>
            <dd>{q.data.data.email}</dd>
            <dt>Address</dt>
            <dd>{q.data.data.address}</dd>
            <dt>Role</dt>
            <dd>{roleLabel(q.data.data.role)}</dd>
            {q.data.data.role === 'STORE_OWNER' && (
              <>
                <dt>Associated store</dt>
                <dd>{q.data.data.store?.name ?? 'No store assigned'}</dd>
                {q.data.data.store && (
                  <>
                    <dt>Store average rating</dt>
                    <dd>
                      <Average
                        value={q.data.data.store.averageRating}
                        count={q.data.data.store.ratingCount}
                      />
                    </dd>
                  </>
                )}
              </>
            )}
          </dl>
        </section>
      )}
    </>
  );
}
