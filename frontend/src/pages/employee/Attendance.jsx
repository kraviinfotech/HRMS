import { useEffect } from "react";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Badge } from "../../components/ui/Badge.jsx";
import { formatDate } from "../../utils/format.js";
import { useResource } from "../../hooks/useResource.js";
import { attendanceMetrics, attendanceTime } from "../../utils/attendance.js";

export default function EmployeeAttendance() {
  const { items, loading, error, reload } = useResource("/attendance");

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
      <h1 className="text-2xl font-semibold">My Attendance</h1>
      <DataTable
        columns={[
          { key: "date", label: "Date", render: (row) => formatDate(row.date) },
          { key: "status", label: "Status", render: (row) => <Badge value={attendanceMetrics(row).status} /> },
          { key: "shift", label: "Shift", render: (row) => attendanceMetrics(row).shift },
          { key: "checkInAt", label: "In Time", render: (row) => attendanceTime(row.checkInAt) },
          { key: "checkOutAt", label: "Out Time", render: (row) => attendanceTime(row.checkOutAt) },
          { key: "lateBy", label: "Late By", render: (row) => attendanceMetrics(row).lateBy },
          { key: "earlyBy", label: "Early By", render: (row) => attendanceMetrics(row).earlyBy },
          { key: "overtime", label: "Total OT", render: (row) => attendanceMetrics(row).overtime },
          { key: "durationMinutes", label: "Duration", render: (row) => attendanceMetrics(row).duration },
          { key: "totalDuration", label: "T Duration", render: (row) => attendanceMetrics(row).totalDuration },
        ]}
        rows={items}
        loading={loading}
        error={error}
      />
    </div>
  );
}
