import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { Badge } from "../../components/ui/Badge.jsx";
import { Modal } from "../../components/ui/Modal.jsx";
import { TimesheetDetails } from "../../components/timesheets/TimesheetDetails.jsx";
import { ResourcePage } from "../../components/resource/ResourcePage.jsx";
import { formatDate, minutesToHours } from "../../utils/format.js";

export default function Timesheets() {
  const [selectedTimesheet, setSelectedTimesheet] = useState(null);

  return (
    <>
      <ResourcePage
        title="Timesheet Management"
        endpoint="/timesheets"
        columns={[
          {
            key: "date",
            label: "Date",
            render: (row) => (
              <button
                type="button"
                className="page-accent-link rounded-sm font-medium underline-offset-4 hover:underline focus-ring"
                onClick={() => setSelectedTimesheet(row)}
                aria-label={`View timesheet details for ${row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : "employee"} on ${formatDate(row.date)}`}
              >
                {formatDate(row.date)}
              </button>
            ),
          },
          { key: "employee", label: "Employee", render: (row) => row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : "-" },
          { key: "totalMinutes", label: "Total", render: (row) => minutesToHours(row.totalMinutes) },
          { key: "entries", label: "Entries", render: (row) => row.entries?.length || 0 },
          { key: "status", label: "Status", render: (row) => <Badge value={row.status} /> },
        ]}
        filters={[{ name: "status", label: "Status", options: ["draft", "submitted", "approved", "rejected", "correction_requested"].map((value) => ({ value, label: value })) }]}
        rowActions={[
          { label: "Approve", icon: Check, path: (row) => `/timesheets/${row._id}/review`, body: { status: "approved", note: "Approved" }, disabled: (row) => row.status !== "submitted" },
          { label: "Corrections", icon: RotateCcw, path: (row) => `/timesheets/${row._id}/review`, body: { status: "correction_requested", note: "Correction requested" }, disabled: (row) => row.status !== "submitted" },
          { label: "Reject", icon: X, variant: "danger", path: (row) => `/timesheets/${row._id}/review`, body: { status: "rejected", note: "Rejected" }, disabled: (row) => row.status !== "submitted" },
        ]}
      />

      <Modal
        open={Boolean(selectedTimesheet)}
        title="Timesheet details"
        onClose={() => setSelectedTimesheet(null)}
      >
        {selectedTimesheet ? <TimesheetDetails timesheet={selectedTimesheet} /> : null}
      </Modal>
    </>
  );
}
