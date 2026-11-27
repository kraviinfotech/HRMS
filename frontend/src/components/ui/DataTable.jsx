import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "./Button.jsx";
import { EmptyState } from "./EmptyState.jsx";
import { Spinner } from "./Spinner.jsx";

export function DataTable({
  columns,
  rows,
  loading,
  error,
  meta,
  onPage,
  search,
  onSearch,
  searchPlaceholder = "Search",
  actions,
  emptyTitle = "No records found",
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.035)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <div className="flex flex-col gap-3 border-b border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        {onSearch ? (
          <label className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className="focus-ring w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm transition placeholder:text-slate-400 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:focus:bg-slate-900"
              placeholder={searchPlaceholder}
              value={search}
              onChange={(event) => onSearch(event.target.value)}
            />
          </label>
        ) : (
          <span />
        )}
        {actions}
      </div>

      {loading ? (
        <div className="flex h-52 items-center justify-center bg-slate-50/50 dark:bg-slate-950/30">
          <Spinner />
        </div>
      ) : error ? (
        <div className="m-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">{error}</div>
      ) : rows.length === 0 ? (
        <EmptyState title={emptyTitle} />
      ) : (
        <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
          <table className="min-w-full divide-y divide-slate-100 text-left text-sm dark:divide-slate-800">
            <thead className="bg-slate-50/80 text-[11px] uppercase tracking-[0.08em] text-slate-500 dark:bg-slate-950/70 dark:text-slate-400">
              <tr>
                {columns.map((column) => (
                  <th key={column.key} className="whitespace-nowrap px-4 py-3.5 font-semibold">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row) => (
                <tr key={row.id || row._id} className="page-accent-row transition-colors hover:bg-blue-50/45 dark:hover:bg-slate-800/55">
                  {columns.map((column, index) => (
                    <td key={column.key} className={`whitespace-nowrap px-4 py-3.5 ${index === 0 ? "font-medium text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-300"}`}>
                      {column.render ? column.render(row) : row[column.key] || "-"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {meta ? (
        <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3.5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Page {meta.page} of {meta.pages} - {meta.total} records
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" icon={ChevronLeft} disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
              Prev
            </Button>
            <Button variant="secondary" icon={ChevronRight} disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
