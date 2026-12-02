import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from 'react';
import {
  Eye,
  EyeOff,
  Star,
  X,
  ChevronUp,
  ChevronDown,
  Store as StoreIcon,
} from 'lucide-react';
import { z } from 'zod';
import { ApiError } from '../api';

export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark">
        <StoreIcon size={21} />
      </span>
      StoreRate<span className="brand-dot">.</span>
    </span>
  );
}
export function Loading() {
  return (
    <div role="status" className="loading">
      <span className="spinner" />
      Loading…
    </div>
  );
}
export function ErrorBox({
  error,
  retry,
}: {
  error: Error | null;
  retry?: () => void;
}) {
  return error ? (
    <div role="alert" className="error-box">
      {error.message}
      {retry && (
        <button className="text-button" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  ) : null;
}
export function Average({
  value,
  count,
}: {
  value: number | null;
  count?: number;
}) {
  return value === null ? (
    <span className="muted">Not yet rated</span>
  ) : (
    <span className="average">
      <Star size={17} fill="currentColor" />
      <strong>{value.toFixed(1)}</strong>
      <span className="muted">
        / 5
        {count !== undefined
          ? ` · ${count} rating${count === 1 ? '' : 's'}`
          : ''}
      </span>
    </span>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <StoreIcon size={28} />
      <h3>No results yet</h3>
      <p>{children}</p>
    </div>
  );
}
export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  );
}
export function Pagination({
  meta,
  onPage,
}: {
  meta: { total: number; page: number; pageSize: number };
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(meta.total / meta.pageSize));
  return (
    <div className="pagination">
      <span>
        {meta.total === 0
          ? '0 results'
          : `${(meta.page - 1) * meta.pageSize + 1}–${Math.min(meta.page * meta.pageSize, meta.total)} of ${meta.total} results`}
      </span>
      <div>
        <button
          className="button secondary"
          disabled={meta.page <= 1}
          onClick={() => onPage(meta.page - 1)}
        >
          Previous
        </button>
        <span>
          Page {meta.page} of {pages}
        </span>
        <button
          className="button secondary"
          disabled={meta.page >= pages}
          onClick={() => onPage(meta.page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
export function SortHeader({
  label,
  field,
  sort,
  direction,
  onSort,
}: {
  label: string;
  field: string;
  sort: string;
  direction: string;
  onSort: (field: string) => void;
}) {
  return (
    <th
      aria-sort={
        sort === field
          ? direction === 'asc'
            ? 'ascending'
            : 'descending'
          : 'none'
      }
    >
      <button aria-label={label} onClick={() => onSort(field)}>
        {label}
        {sort === field ? (
          direction === 'asc' ? (
            <ChevronUp size={14} />
          ) : (
            <ChevronDown size={14} />
          )
        ) : (
          <span className="sort-placeholder">↕</span>
        )}
      </button>
    </th>
  );
}
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={onClose} aria-labelledby="dialog-title">
      <div className="dialog-heading">
        <h2 id="dialog-title">{title}</h2>
        <button
          aria-label="Close dialog"
          className="icon-button"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export type FieldSpec = {
  name: string;
  label: string;
  type?: string;
  hint?: string;
  options?: { value: string; label: string }[];
  required?: boolean;
  defaultValue?: string;
  autoComplete?: string;
};
export function Field({ field, error }: { field: FieldSpec; error?: string }) {
  const [visible, setVisible] = useState(false),
    inputId = field.name.replaceAll('.', '-');
  const common = {
    name: field.name,
    id: inputId,
    required: field.required !== false,
    defaultValue: field.defaultValue,
    'aria-invalid': !!error,
    'aria-describedby': error
      ? inputId + '-error'
      : field.hint
        ? inputId + '-hint'
        : undefined,
  };
  return (
    <div className="field">
      <label htmlFor={inputId}>{field.label}</label>
      {field.type === 'textarea' ? (
        <textarea {...common} rows={3} maxLength={802} />
      ) : field.options ? (
        <select {...common}>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <div className="input-wrap">
          <input
            {...common}
            type={
              field.type === 'password'
                ? visible
                  ? 'text'
                  : 'password'
                : (field.type ?? 'text')
            }
            autoComplete={field.autoComplete}
            maxLength={
              field.type === 'password'
                ? 128
                : field.type === 'email'
                  ? 254
                  : 120
            }
          />
          {field.type === 'password' && (
            <button
              type="button"
              className="password-toggle"
              aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          )}
        </div>
      )}
      {error ? (
        <p className="field-error" id={inputId + '-error'}>
          {error}
        </p>
      ) : field.hint ? (
        <p className="field-hint" id={inputId + '-hint'}>
          {field.hint}
        </p>
      ) : null}
    </div>
  );
}
export const personFields: FieldSpec[] = [
  {
    name: 'name',
    label: 'Full name',
    hint: '20–60 characters, as required by the assignment.',
    autoComplete: 'name',
  },
  {
    name: 'email',
    label: 'Email address',
    type: 'email',
    autoComplete: 'email',
  },
  {
    name: 'address',
    label: 'Address',
    type: 'textarea',
    hint: 'Required. Maximum 400 characters.',
  },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    hint: '8–16 characters, one uppercase letter and one special character.',
    autoComplete: 'new-password',
  },
];
export function DataForm({
  schema,
  fields,
  onSubmit,
  submitLabel,
  children,
  transform,
  onSuccess,
}: {
  schema: z.ZodType<Record<string, unknown>>;
  fields: FieldSpec[];
  onSubmit: (data: Record<string, unknown>) => Promise<unknown>;
  submitLabel: string;
  children?: ReactNode;
  transform?: (data: Record<string, unknown>) => unknown;
  onSuccess?: () => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({}),
    [error, setError] = useState<Error | null>(null),
    [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    setErrors({});
    setError(null);
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const result = schema.safeParse(transform ? transform(raw) : raw);
    if (!result.success) {
      setErrors(
        Object.fromEntries(
          result.error.issues.map((i) => [i.path.join('.'), i.message]),
        ),
      );
      return;
    }
    pendingRef.current = true;
    setPending(true);
    try {
      await onSubmit(result.data);
      onSuccess?.();
    } catch (e) {
      const err = e instanceof Error ? e : new Error('Request failed.');
      setError(err);
      if (err instanceof ApiError) setErrors(err.fields);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }
  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="data-form">
      {fields.map((f) => (
        <Field key={f.name} field={f} error={errors[f.name]} />
      ))}
      {children}
      <ErrorBox error={error} />
      <button className="button primary" type="submit" disabled={pending}>
        {pending ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
