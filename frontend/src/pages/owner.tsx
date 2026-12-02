import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Star, MessageSquare } from 'lucide-react';
import { api, params } from '../api';
import type { List, Rating, Store } from '../types';
import {
  Average,
  Empty,
  ErrorBox,
  Loading,
  PageHeading,
  Pagination,
  SortHeader,
} from '../components/ui';
import { Filters, useListState } from '../components/list-controls';
type Dashboard = {
  data: {
    store: Store | null;
    averageRating: number | null;
    ratingCount: number;
  };
};
export function OwnerDashboard() {
  const q = useQuery({
    queryKey: ['owner', 'dashboard'],
    queryFn: () => api<Dashboard>('/owner/dashboard'),
  });
  return (
    <>
      <PageHeading
        title="My store"
        description="See how your customers experience your store."
      />
      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : !q.data.data.store ? (
        <Empty>
          Your account is ready. Ask an administrator to associate your store.
        </Empty>
      ) : (
        <>
          <section className="panel owner-store">
            <span className="eyebrow">YOUR REGISTERED STORE</span>
            <h2>{q.data.data.store.name}</h2>
            <p className="store-address">
              <MapPin size={17} />
              {q.data.data.store.address}
            </p>
            <p className="muted">{q.data.data.store.email}</p>
          </section>
          <div className="stats owner-stats">
            <div className="stat">
              <Star size={22} />
              <div className="stat-average">
                <Average value={q.data.data.averageRating} />
              </div>
              <span>Average customer rating</span>
            </div>
            <div className="stat">
              <MessageSquare size={22} />
              <strong>{q.data.data.ratingCount}</strong>
              <span>Total submitted ratings</span>
            </div>
          </div>
          <section className="panel">
            <h2>Listen to your customers</h2>
            <p className="muted">
              View individual ratings and when they were last updated.
            </p>
            <Link className="button primary" to="/owner/ratings">
              View customer ratings
            </Link>
          </section>
        </>
      )}
    </>
  );
}
export function OwnerRatings() {
  const state = useListState('updatedAt', 'desc');
  const q = useQuery({
    queryKey: ['owner', 'ratings', state.values],
    queryFn: () => api<List<Rating>>('/owner/ratings?' + params(state.values)),
  });
  return (
    <>
      <PageHeading
        title="Customer ratings"
        description="Feedback for your store. Customer contact details stay private."
      />
      <section className="panel table-panel">
        <Filters
          fields={[{ name: 'name', label: 'Customer name' }]}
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
                    {[
                      { field: 'name', label: 'Customer name' },
                      { field: 'rating', label: 'Rating' },
                      { field: 'updatedAt', label: 'Last submitted / updated' },
                    ].map((c) => (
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
                  {q.data.data.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.user.name}</strong>
                      </td>
                      <td>
                        <Average value={r.rating} />
                      </td>
                      <td>
                        {new Date(r.updatedAt).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!q.data.data.length && (
              <Empty>No customer ratings match this view yet.</Empty>
            )}
            <Pagination meta={q.data.meta} onPage={state.page} />
          </>
        )}
      </section>
    </>
  );
}
