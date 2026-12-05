import { useEffect, useMemo, useState } from "react";
import { Check, Download, FileText, X } from "lucide-react";
import { api } from "../../api/client.js";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { Badge } from "../../components/ui/Badge.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Card, CardBody } from "../../components/ui/Card.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { Select } from "../../components/ui/Select.jsx";
import { useAsyncAction } from "../../hooks/useAsyncAction.js";
import { useResource } from "../../hooks/useResource.js";
import { downloadFromApi } from "../../utils/download.js";
import { formatDate, humanize } from "../../utils/format.js";
import { attendanceMetrics, attendanceTime } from "../../utils/attendance.js";

const ACTIVE_STATUSES = ["present", "absent", "late", "half_day", "on_leave", "missing_checkout"];

function dateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function currentPeriodRange(period) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  const end = new Date(today);

  if (period === "week") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    end.setTime(start.getTime());
    end.setDate(end.getDate() + 6);
  } else if (period === "month") {
    start.setDate(1);
    end.setMonth(end.getMonth() + 1, 0);
  } else if (period === "year") {
    start.setMonth(0, 1);
    end.setMonth(11, 31);
  }

  return { from: dateInputValue(start), to: dateInputValue(end) };
}

export default function Attendance() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({});
  const [period, setPeriod] = useState("all");
  const [confirm, setConfirm] = useState(null);
  const { loading: actionLoading, run } = useAsyncAction();
  const params = useMemo(() => ({ page, ...filters }), [page, filters]);
  const exportParams = useMemo(() => ({ ...filters }), [filters]);
  const { items, meta, loading, error, reload } = useResource("/attendance", params);
  const { items: employees } = useResource("/employees", { limit: 100 });

  const employeeOptions = useMemo(
    () =>
      employees.map((employee) => ({
        value: employee._id,
        label: `${employee.employeeCode} - ${employee.firstName} ${employee.lastName}`,
      })),
    [employees],
  );

  const columns = useMemo(
    () => [
      { key: "date", label: "Date", render: (row) => formatDate(row.date) },
      { key: "employeeCode", label: "Employee ID", render: (row) => row.employee?.employeeCode || "-" },
      { key: "employee", label: "Employee", render: (row) => (row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : "-") },
      { key: "status", label: "Status", render: (row) => <Badge value={attendanceMetrics(row).status} /> },
      { key: "shift", label: "Shift", render: (row) => attendanceMetrics(row).shift },
      { key: "checkInAt", label: "In Time", render: (row) => attendanceTime(row.checkInAt) },
      { key: "checkOutAt", label: "Out Time", render: (row) => attendanceTime(row.checkOutAt) },
      { key: "lateBy", label: "Late By", render: (row) => attendanceMetrics(row).lateBy },
      { key: "earlyBy", label: "Early By", render: (row) => attendanceMetrics(row).earlyBy },
      { key: "overtime", label: "Total OT", render: (row) => attendanceMetrics(row).overtime },
      { key: "durationMinutes", label: "Duration", render: (row) => attendanceMetrics(row).duration },
      { key: "totalDuration", label: "T Duration", render: (row) => attendanceMetrics(row).totalDuration },
      { key: "correction", label: "Correction", render: (row) => <Badge value={row.correctionRequest?.status || "none"} /> },
      {
        key: "actions",
        label: "Actions",
        render: (row) => (
          <div className="flex w-max flex-nowrap items-center gap-2">
            <Button
              icon={Check}
              size="sm"
              variant="secondary"
              disabled={row.correctionRequest?.status !== "pending"}
              onClick={() => setConfirm({ action: "approve", row })}
            >
              Approve
            </Button>
            <Button
              icon={X}
              size="sm"
              variant="danger"
              disabled={row.correctionRequest?.status !== "pending"}
              onClick={() => setConfirm({ action: "reject", row })}
            >
              Reject
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  function setFilter(name, value) {
    setPage(1);
    if (name === "from" || name === "to") setPeriod("custom");
    setFilters((current) => ({ ...current, [name]: value || undefined }));
  }

  function setPeriodFilter(value) {
    setPage(1);
    setPeriod(value);
    if (value === "all") {
      setFilters((current) => {
        const otherFilters = { ...current };
        delete otherFilters.from;
        delete otherFilters.to;
        return otherFilters;
      });
    } else if (value !== "custom") {
      setFilters((current) => ({ ...current, ...currentPeriodRange(value) }));
    }
  }

  async function confirmAction() {
    const status = confirm.action === "approve" ? "approved" : "rejected";
    await run(
      () => api.patch(`/attendance/${confirm.row._id}/correction`, { status, note: `${status === "approved" ? "Approved" : "Rejected"} by admin` }),
      `Correction ${status}`,
    );
    setConfirm(null);
    reload();
  }

  async function downloadReport() {
    const suffix = [filters.from, filters.to].filter(Boolean).join("_to_");
    const generatedAt = new Date().toISOString().replaceAll(":", "-").replace(/\.\d{3}Z$/, "Z");
    await run(
      () => downloadFromApi("/attendance/export", `attendance-report-current${suffix ? `-${suffix}` : ""}-${generatedAt}.xlsx`, exportParams),
      "Attendance report downloaded",
    );
  }

  async function downloadPdfReport() {
    const suffix = [filters.from, filters.to].filter(Boolean).join("_to_");
    const generatedAt = new Date().toISOString().replaceAll(":", "-").replace(/\.\d{3}Z$/, "Z");
    await run(
      () => downloadFromApi("/attendance/export/pdf", `attendance-report-current${suffix ? `-${suffix}` : ""}-${generatedAt}.pdf`, exportParams),
      "Attendance PDF downloaded",
    );
  }

  useEffect(() => {
    let lastRefreshAt = 0;
    function refreshAttendance() {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastRefreshAt < 1000) return;
      lastRefreshAt = now;
      void reload({ quiet: true });
    }

    window.addEventListener("focus", refreshAttendance);
    document.addEventListener("visibilitychange", refreshAttendance);

    return () => {
      window.removeEventListener("focus", refreshAttendance);
      document.removeEventListener("visibilitychange", refreshAttendance);
    };
  }, [reload]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold tracking-normal text-slate-950 dark:text-white">Attendance Management</h1>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button icon={Download} variant="secondary" loading={actionLoading} loadingLabel="Downloading..." onClick={downloadReport}>
            Download Excel
          </Button>
          <Button icon={FileText} variant="secondary" loading={actionLoading} loadingLabel="Downloading..." onClick={downloadPdfReport}>
            Download PDF
          </Button>
        </div>
      </div>

      <Card>
        <CardBody className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <Select
            label="Period"
            value={period}
            options={[
              { value: "all", label: "All time" },
              { value: "day", label: "Day" },
              { value: "week", label: "Week (Mon–Sun)" },
              { value: "month", label: "Month" },
              { value: "year", label: "Year" },
              { value: "custom", label: "Custom dates" },
            ]}
            onChange={(event) => setPeriodFilter(event.target.value)}
          />
          <Input label="From date" type="date" value={filters.from || ""} onChange={(event) => setFilter("from", event.target.value)} />
          <Input label="To date" type="date" value={filters.to || ""} onChange={(event) => setFilter("to", event.target.value)} />
          <Select
            label="Employee"
            value={filters.employee || ""}
            options={[{ label: "All employees", value: "" }, ...employeeOptions]}
            onChange={(event) => setFilter("employee", event.target.value)}
          />
          <Select
            label="Status"
            value={filters.status || ""}
            options={[{ label: "All statuses", value: "" }, ...ACTIVE_STATUSES.map((value) => ({ value, label: humanize(value) }))]}
            onChange={(event) => setFilter("status", event.target.value)}
          />
        </CardBody>
      </Card>

      <DataTable columns={columns} rows={items} loading={loading} error={error} meta={meta} onPage={setPage} emptyTitle="No attendance records found" />

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.action === "approve" ? "Approve correction" : "Reject correction"}
        message="Please confirm this attendance correction action."
        confirmLabel={confirm?.action === "approve" ? "Approve" : "Reject"}
        loading={actionLoading}
        onCancel={() => setConfirm(null)}
        onConfirm={confirmAction}
      />
    </div>
  );
}
