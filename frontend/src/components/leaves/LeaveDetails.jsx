import { Badge } from "../ui/Badge.jsx";
import { formatDate, formatDateTime } from "../../utils/format.js";

export function LeaveDetails({ leave }) {
  const employeeName = leave.employee
    ? `${leave.employee.firstName} ${leave.employee.lastName}`
    : "Unknown employee";

  return (
    <div className="space-y-5">
      <dl className="grid gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Employee</dt>
          <dd className="mt-1 font-medium text-slate-900 dark:text-white">{employeeName}</dd>
          {leave.employee?.employeeCode ? (
            <dd className="text-sm text-slate-500">{leave.employee.employeeCode}</dd>
          ) : null}
          {leave.employee?.department ? (
            <dd className="text-sm text-slate-500">{leave.employee.department}</dd>
          ) : null}
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Leave type</dt>
          <dd className="mt-1 font-medium text-slate-900 dark:text-white">{leave.type}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Start date</dt>
          <dd className="mt-1 font-medium text-slate-900 dark:text-white">{formatDate(leave.startDate)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">End date</dt>
          <dd className="mt-1 font-medium text-slate-900 dark:text-white">{formatDate(leave.endDate)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Days requested</dt>
          <dd className="mt-1 font-medium text-slate-900 dark:text-white">{leave.days}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Half day</dt>
          <dd className="mt-1 font-medium text-slate-900 dark:text-white">{leave.halfDay ? "Yes" : "No"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status</dt>
          <dd className="mt-1"><Badge value={leave.status} /></dd>
        </div>
        {leave.createdAt ? (
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Applied</dt>
            <dd className="mt-1 text-sm text-slate-700 dark:text-slate-300">{formatDateTime(leave.createdAt)}</dd>
          </div>
        ) : null}
        {leave.reviewedAt ? (
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reviewed</dt>
            <dd className="mt-1 text-sm text-slate-700 dark:text-slate-300">{formatDateTime(leave.reviewedAt)}</dd>
          </div>
        ) : null}
      </dl>

      <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Reason</h3>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-slate-300">
          {leave.reason || "No reason provided."}
        </p>
      </section>

      {leave.reviewNote ? (
        <section className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Review note</h3>
          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{leave.reviewNote}</p>
        </section>
      ) : null}
    </div>
  );
}
