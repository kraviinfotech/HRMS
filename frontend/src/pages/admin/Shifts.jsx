import { useState } from "react";
import { api } from "../../api/client.js";
import { Badge } from "../../components/ui/Badge.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Card, CardBody } from "../../components/ui/Card.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { Modal } from "../../components/ui/Modal.jsx";
import { ResourcePage } from "../../components/resource/ResourcePage.jsx";
import { Select } from "../../components/ui/Select.jsx";
import { useAsyncAction } from "../../hooks/useAsyncAction.js";
import { useResource } from "../../hooks/useResource.js";

const fields = [
  { name: "name", label: "Shift name", required: true },
  { name: "startTime", label: "Start time", type: "time", required: true, defaultValue: "09:00" },
  { name: "endTime", label: "End time", type: "time", required: true, defaultValue: "18:00" },
  { name: "graceMinutes", label: "Late grace (minutes)", type: "number", min: 0, max: 180, defaultValue: 10 },
  { name: "weeklyOffDay", label: "Weekly off", type: "select", defaultValue: "0", options: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((label, value) => ({ value: String(value), label })) },
];

export default function Shifts() {
  const [employeePage, setEmployeePage] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [selectedShift, setSelectedShift] = useState("");
  const [resetMode, setResetMode] = useState("after_hours");
  const [resetHours, setResetHours] = useState("");
  const [resetTime, setResetTime] = useState("");
  const { items: employees, meta, loading, error, reload } = useResource("/employees", { page: employeePage, limit: 100 });
  const { items: shifts } = useResource("/admin/shifts");
  const { loading: saving, run } = useAsyncAction();

  function editEmployee(employee) {
    setSelectedEmployee(employee);
    setSelectedShift(employee.shift?._id || "");
    setResetMode(employee.attendanceResetMode || "after_hours");
    setResetHours(employee.attendanceResetHours ?? "");
    setResetTime(employee.attendanceResetTime ?? "");
  }

  async function saveEmployeeSettings() {
    await run(
      () => api.patch(`/employees/${selectedEmployee._id}`, {
        shift: selectedShift,
        attendanceResetMode: resetMode,
        attendanceResetHours: resetMode === "after_hours" ? resetHours : "",
        attendanceResetTime: resetMode === "at_time" ? resetTime : "",
      }),
      "Employee shift and reset settings saved",
    );
    setSelectedEmployee(null);
    reload();
  }

  return (
    <div className="space-y-6">
      <ResourcePage
        title="Shift Management"
        endpoint="/admin/shifts"
        createLabel="Add shift"
        fields={fields}
        transformPayload={(payload) => {
          const { weeklyOffDay, ...shift } = payload;
          return { ...shift, weeklyOffs: [Number(weeklyOffDay)] };
        }}
        columns={[
          { key: "name", label: "Shift" },
          { key: "startTime", label: "In time" },
          { key: "endTime", label: "Out time" },
          { key: "graceMinutes", label: "Grace (minutes)" },
          { key: "active", label: "Status", render: (row) => <Badge value={row.active ? "active" : "inactive"} /> },
        ]}
        emptyTitle="No shifts configured"
      />

      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-950 dark:text-white">Employee shift and reset settings</h2>
          <p className="mt-1 text-sm text-slate-500">Set each employee’s shift and choose whether check-in resets after a number of hours or at a daily clock time.</p>
        </div>
        <Card>
          <CardBody className="p-0">
            <DataTable
              columns={[
                { key: "employeeCode", label: "Employee ID" },
                { key: "name", label: "Employee", render: (row) => `${row.firstName} ${row.lastName}` },
                { key: "department", label: "Department" },
                { key: "shift", label: "Assigned shift", render: (row) => row.shift?.name || "Not assigned" },
                { key: "reset", label: "Check-in reset", render: (row) => row.attendanceResetMode === "at_time" && row.attendanceResetTime ? `Daily at ${row.attendanceResetTime}` : row.attendanceResetHours ? `After ${row.attendanceResetHours} hours` : "Company default" },
                { key: "actions", label: "Actions", render: (row) => <Button variant="secondary" onClick={() => editEmployee(row)}>Set shift / reset</Button> },
              ]}
              rows={employees}
              loading={loading}
              error={error}
              meta={meta}
              onPage={setEmployeePage}
              emptyTitle="No employees found"
            />
          </CardBody>
        </Card>
      </section>

      <Modal open={Boolean(selectedEmployee)} title={`Attendance settings: ${selectedEmployee?.firstName || ""} ${selectedEmployee?.lastName || ""}`} onClose={() => setSelectedEmployee(null)}>
        <div className="space-y-4">
          <Select
            label="Assigned shift"
            value={selectedShift}
            options={[{ value: "", label: "No assigned shift" }, ...shifts.map((shift) => ({ value: shift._id, label: `${shift.name} (${shift.startTime}–${shift.endTime})${shift.active ? "" : " (inactive)"}` }))]}
            onChange={(event) => setSelectedShift(event.target.value)}
          />
          <Select
            label="Check-in reset option"
            value={resetMode}
            options={[
              { value: "after_hours", label: "After check-in hours" },
              { value: "at_time", label: "At a daily time" },
            ]}
            onChange={(event) => setResetMode(event.target.value)}
          />
          {resetMode === "after_hours" ? (
            <div>
              <Input label="Reset after (hours)" type="number" min="1" max="72" value={resetHours} placeholder="Company default" onChange={(event) => setResetHours(event.target.value)} />
              <p className="mt-1 text-xs text-slate-500">Example: 24 hours resets next day at the same time as check-in. Blank uses the company default.</p>
            </div>
          ) : (
            <div>
              <Input label="Daily reset time" type="time" value={resetTime} onChange={(event) => setResetTime(event.target.value)} />
              <p className="mt-1 text-xs text-slate-500">The open check-in resets at this time; for example, 01:00.</p>
            </div>
          )}
          <div className="flex justify-end">
            <Button loading={saving} disabled={resetMode === "at_time" && !resetTime} onClick={saveEmployeeSettings}>Save settings</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
