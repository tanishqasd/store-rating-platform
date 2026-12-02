import { useState } from 'react';
import { Search } from 'lucide-react';
export function useListState(defaultSort = 'name', defaultDirection = 'asc') {
  const [values, setValues] = useState<Record<string, string | number>>({
    page: 1,
    pageSize: 10,
    sort: defaultSort,
    direction: defaultDirection,
  });
  return {
    values,
    page: (page: number) => setValues((v) => ({ ...v, page })),
    filter: (fields: Record<string, string>) =>
      setValues((v) => ({ ...v, ...fields, page: 1 })),
    sort: (sort: string) =>
      setValues((v) => ({
        ...v,
        sort,
        direction: v.sort === sort && v.direction === 'asc' ? 'desc' : 'asc',
        page: 1,
      })),
  };
}
export function Filters({
  fields,
  onApply,
  role = false,
}: {
  fields: { name: string; label: string }[];
  onApply: (fields: Record<string, string>) => void;
  role?: boolean;
}) {
  return (
    <form
      className="filters"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(
          Object.fromEntries(new FormData(e.currentTarget)) as Record<
            string,
            string
          >,
        );
      }}
    >
      <div className="filter-fields">
        {fields.map((f) => (
          <div key={f.name}>
            <label htmlFor={'filter-' + f.name}>{f.label}</label>
            <div className="search-input">
              <Search size={16} />
              <input
                type="search"
                id={'filter-' + f.name}
                name={f.name}
                placeholder={`Search ${f.label.toLowerCase()}`}
                maxLength={400}
              />
            </div>
          </div>
        ))}
        {role && (
          <div>
            <label htmlFor="filter-role">Role</label>
            <select id="filter-role" name="role">
              <option value="">All roles</option>
              <option value="USER">Normal user</option>
              <option value="STORE_OWNER">Store owner</option>
              <option value="ADMIN">Administrator</option>
            </select>
          </div>
        )}
      </div>
      <div className="filter-actions">
        <button className="button secondary" type="submit">
          Apply filters
        </button>
        <button
          className="text-button"
          type="reset"
          onClick={() =>
            onApply(
              Object.fromEntries([
                ...fields.map((f) => [f.name, '']),
                ...(role ? [['role', '']] : []),
              ]),
            )
          }
        >
          Clear
        </button>
      </div>
    </form>
  );
}
