import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';
import { Link } from 'react-router-dom';

import { cx } from './utils';

export function Panel({
  title,
  children,
  className,
}: {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <article className={cx('panel', className)}>
      {title ? <h2 className="panel__title">{title}</h2> : null}
      {children}
    </article>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'accent' | 'ghost' | 'danger';
  block?: boolean;
};

export function Button({
  variant = 'primary',
  block = false,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'button',
        variant === 'primary' && 'button--primary',
        variant === 'accent' && 'button--accent',
        variant === 'danger' && 'button--danger',
        variant === 'ghost' && 'button--ghost',
        block && 'button--block',
        className,
      )}
      {...props}
    />
  );
}

interface FieldProps {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  hint?: ReactNode;
}

export function Field({ label, htmlFor, children, hint }: FieldProps) {
  return (
    <label className="form__field" htmlFor={htmlFor}>
      <span className="form__label">{label}</span>
      {children}
      {hint ? <span className="form__hint">{hint}</span> : null}
    </label>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement>;

export function Input({ className, ...props }: InputProps) {
  return <input className={cx('form__input', className)} {...props} />;
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement>;

export function Select({ className, children, ...props }: SelectProps) {
  return (
    <select className={cx('form__input', className)} {...props}>
      {children}
    </select>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  const modifier =
    normalized === 'PENDING'
      ? 'status--pending'
      : normalized === 'REJECTED'
        ? 'status--rejected'
        : normalized === 'APPROVED'
          ? 'status--approved'
          : '';
  return <span className={cx('status', modifier)}>{normalized}</span>;
}

interface Crumb {
  readonly label: string;
  readonly to?: string;
}

export function Breadcrumb({ items }: { items: readonly Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumb">
      <ol className="breadcrumb__list">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="breadcrumb__item">
              {item.to && !isLast ? (
                <Link to={item.to} className="breadcrumb__link">
                  {item.label}
                </Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined} className="breadcrumb__current">
                  {item.label}
                </span>
              )}
              {!isLast ? (
                <span aria-hidden="true" className="breadcrumb__sep">
                  /
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="panel__placeholder">{children}</p>;
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="toolbar">{children}</div>;
}

export function DataTable({ head, children }: { head: readonly ReactNode[]; children: ReactNode }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            {head.map((cell, index) => (
              <th key={index} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  total?: number;
}

export function Pagination({ page, totalPages, onPageChange, total }: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);
  return (
    <div className="pagination" role="navigation" aria-label="Pagination">
      <span className="pagination__info" aria-live="polite">
        Halaman {safePage} dari {safeTotalPages}
        {typeof total === 'number' ? ` · Total ${total}` : ''}
      </span>
      <div className="pagination__actions">
        <Button variant="ghost" disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)}>
          Sebelumnya
        </Button>
        <Button
          variant="ghost"
          disabled={safePage >= safeTotalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Berikutnya
        </Button>
      </div>
    </div>
  );
}
