import { Badge } from "../ui/Badge.jsx";
import { formatDate, formatDateTime, minutesToHours } from "../../utils/format.js";

export function TimesheetDetails({ timesheet }) {
  const employeeName = timesheet.employee
    ? `${timesheet.employee.firstName} ${timesheet.employee.lastName}`
    : "Unknown employee";

  return (
    <div className="space-y-5">
      <dl className="grid gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Employee</dt>
          <dd className="mt-1 font-medium text-slate-900 dark:text-white">{employeeName}</dd>
          {timesheet.employee?.employeeCode ? (
            <dd className="text-sm text-slate-500">{timesheet.employee.employeeCode}</dd>
          ) : null}
          {timesheet.employee?.department ? (
            <dd className="text-sm text-slate-500">{timesheet.employee.department}</dd>
          ) : null}
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Work date</dt>
          <dd className="mt-1 font-medium text-slate-900 dark:text-white">{formatDate(timesheet.date)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Status</dt>
          <dd className="mt-1"><Badge value={timesheet.status} /></dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total time</dt>
          <dd className="mt-1 font-medium text-slate-900 dark:text-white">{minutesToHours(timesheet.totalMinutes)}</dd>
        </div>
        {timesheet.submittedAt ? (
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Submitted</dt>
            <dd className="mt-1 text-sm text-slate-700 dark:text-slate-300">{formatDateTime(timesheet.submittedAt)}</dd>
          </div>
        ) : null}
      </dl>

      <section>
        <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Submitted entries</h3>
        {timesheet.entries?.length ? (
          <div className="space-y-3">
            {timesheet.entries.map((entry, index) => (
              <article
                key={entry._id || `${entry.description}-${index}`}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Entry {index + 1}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm text-slate-800 dark:text-slate-200">
                      {entry.description}
                    </p>
                  </div>
                  <Badge value={minutesToHours(entry.minutes)} />
                </div>
                {entry.startAt || entry.endAt ? (
                  <p className="mt-3 text-xs text-slate-500">
                    {entry.startAt ? formatDateTime(entry.startAt) : "Start time not set"}
                    {" - "}
                    {entry.endAt ? formatDateTime(entry.endAt) : "End time not set"}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No entries in this timesheet.</p>
        )}
      </section>

      {timesheet.reviewNote ? (
        <section className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Review note</h3>
          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{timesheet.reviewNote}</p>
        </section>
      ) : null}
    </div>
  );
}
