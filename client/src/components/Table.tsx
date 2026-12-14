import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

export interface TableColumn<T> {
  readonly header: string;
  readonly accessor: (row: T, index: number) => React.ReactNode;
  readonly width?: number | string;
}

interface TableProps<T> {
  readonly data: readonly T[];
  readonly columns: readonly TableColumn<T>[];
  readonly pageSize?: number;
  readonly searchable?: boolean;
  readonly searchPlaceholder?: string;
  readonly emptyMessage?: string;
}

/** Tabel Soft Neubrutalism: pencarian, pagination, dan state kosong. */
export function Table<T>({
  data,
  columns,
  pageSize = 10,
  searchable = true,
  searchPlaceholder = 'Cari data...',
  emptyMessage = 'Belum ada data.',
}: TableProps<T>) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle === '') return data;
    return data.filter((row) =>
      columns.some((column) => {
        const value = column.accessor(row, 0);
        if (typeof value === 'string' || typeof value === 'number') {
          return String(value).toLowerCase().includes(needle);
        }
        return false;
      }),
    );
  }, [data, columns, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);

  return (
    <div className="table-panel">
      <div className="table-toolbar">
        {searchable ? (
          <label className="table-search">
            <Search aria-hidden="true" size={16} />
            <input
              type="search"
              value={query}
              placeholder={searchPlaceholder}
              aria-label="Cari data"
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
          </label>
        ) : (
          <span />
        )}
        <span className="table-count">
          {filtered.length} dari {data.length} data
        </span>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.header}
                  style={column.width !== undefined ? { width: column.width } : undefined}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td className="table-empty" colSpan={columns.length}>
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visible.map((row, rowIndex) => (
                <tr key={start + rowIndex}>
                  {columns.map((column, columnIndex) => (
                    <td key={columnIndex}>{column.accessor(row, start + rowIndex)}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="table-pagination">
        <button
          className="button button--small"
          type="button"
          onClick={() => setPage((value) => Math.max(1, value - 1))}
          disabled={currentPage <= 1}
        >
          Sebelumnya
        </button>
        <span className="table-page-label">
          Halaman {currentPage} dari {totalPages}
        </span>
        <button
          className="button button--small"
          type="button"
          onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          disabled={currentPage >= totalPages}
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}
