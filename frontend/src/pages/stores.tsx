import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Star } from 'lucide-react';
import { api, params, send } from '../api';
import type { List, Store } from '../types';
import {
  Average,
  Empty,
  ErrorBox,
  Loading,
  Modal,
  PageHeading,
  Pagination,
} from '../components/ui';
import { Filters, useListState } from '../components/list-controls';
export function RatingEditor({
  store,
  onClose,
  onSaved,
}: {
  store: Store;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [value, setValue] = useState(store.myRating ?? 0),
    [pending, setPending] = useState(false),
    [error, setError] = useState<Error | null>(null);
  const client = useQueryClient();
  return (
    <Modal
      title={store.myRating ? 'Update your rating' : 'Rate this store'}
      onClose={onClose}
    >
      <p className="rating-store-name">{store.name}</p>
      <p className="muted">
        Choose a rating from 1 to 5. You can change it later.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (pending) return;
          if (!value) {
            setError(new Error('Choose a rating before saving.'));
            return;
          }
          setPending(true);
          setError(null);
          try {
            await api(
              '/stores/' + store.id + '/rating',
              send('PUT', { rating: value }),
            );
            await client.invalidateQueries({ queryKey: ['stores'] });
            onSaved();
          } catch (e) {
            setError(e as Error);
          } finally {
            setPending(false);
          }
        }}
      >
        <fieldset className="star-input">
          <legend>Your rating</legend>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className={value >= n ? 'selected' : ''}>
              <input
                type="radio"
                name="rating"
                value={n}
                checked={value === n}
                onChange={() => setValue(n)}
              />
              <Star size={32} fill={value >= n ? 'currentColor' : 'none'} />
              <span>{n}</span>
              <span className="sr-only">star{n === 1 ? '' : 's'}</span>
            </label>
          ))}
        </fieldset>
        <p className="rating-description">
          {value
            ? `${value} / 5 — ${['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'][value]}`
            : 'No rating selected'}
        </p>
        <ErrorBox error={error} />
        <div className="dialog-actions">
          <button
            type="button"
            className="button secondary"
            disabled={pending}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="button primary" disabled={pending}>
            {pending ? 'Saving…' : 'Save rating'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function StoreDirectory() {
  const state = useListState(),
    [selected, setSelected] = useState<Store | null>(null),
    [message, setMessage] = useState('');
  const q = useQuery({
    queryKey: ['stores', state.values],
    queryFn: () => api<List<Store>>('/stores?' + params(state.values)),
  });
  return (
    <>
      <PageHeading
        title="Find your next favourite"
        description="Explore local stores. Share an experience. Help someone choose."
      />
      <div className="directory-toolbar">
        <Filters
          fields={[
            { name: 'name', label: 'Store name' },
            { name: 'address', label: 'Address' },
          ]}
          onApply={state.filter}
        />
        <div className="directory-sort">
          <label htmlFor="directory-sort">Sort by</label>
          <select
            id="directory-sort"
            value={String(state.values.sort)}
            onChange={(e) => state.sort(e.target.value)}
          >
            <option value="name">Store name</option>
            <option value="address">Address</option>
            <option value="averageRating">Overall rating</option>
          </select>
          <button
            className="button secondary"
            onClick={() => state.sort(String(state.values.sort))}
          >
            {state.values.direction === 'asc' ? 'Ascending' : 'Descending'}
          </button>
        </div>
      </div>
      {message && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : (
        <>
          <div className="directory-caption">
            <span>
              {q.data.meta.total} {q.data.meta.total === 1 ? 'store' : 'stores'}{' '}
              to explore
            </span>
            <span>Ratings from the StoreRate community</span>
          </div>
          {q.data.data.length ? (
            <div className="store-grid">
              {q.data.data.map((store) => (
                <article className="store-card" key={store.id}>
                  <div className="store-card-top">
                    <span className="store-initial">
                      {store.name
                        .split(' ')
                        .filter((w) => !['The', 'and'].includes(w))
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join('')}
                    </span>
                    {store.myRating && (
                      <span className="rated-badge">You rated this</span>
                    )}
                  </div>
                  <h2>{store.name}</h2>
                  <p className="store-address">
                    <MapPin size={16} />
                    {store.address}
                  </p>
                  <div className="store-average">
                    <Average
                      value={store.averageRating}
                      count={store.ratingCount}
                    />
                  </div>
                  <div className="store-card-footer">
                    <div>
                      <span>Your rating</span>
                      <strong>
                        {store.myRating
                          ? `${store.myRating} / 5`
                          : 'Not rated yet'}
                      </strong>
                    </div>
                    <button
                      className="button secondary"
                      onClick={() => {
                        setMessage('');
                        setSelected(store);
                      }}
                    >
                      {store.myRating ? 'Edit rating' : 'Rate store'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty>
              No stores match your search. Try clearing the filters.
            </Empty>
          )}
          <Pagination meta={q.data.meta} onPage={state.page} />
        </>
      )}
      {selected && (
        <RatingEditor
          store={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setMessage(
              'Your rating has been saved. Thanks for sharing your experience.',
            );
            setSelected(null);
          }}
        />
      )}
    </>
  );
}
