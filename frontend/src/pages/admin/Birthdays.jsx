import { useState } from "react";
import { Cake, Pencil } from "lucide-react";
import { api } from "../../api/client.js";
import { useAsyncAction } from "../../hooks/useAsyncAction.js";
import { useResource } from "../../hooks/useResource.js";
import { Card, CardBody, CardHeader } from "../../components/ui/Card.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { formatDate } from "../../utils/format.js";
import { Input } from "../../components/ui/Input.jsx";
import { Modal } from "../../components/ui/Modal.jsx";

export default function Birthdays() {
  const { items, loading, error, reload } = useResource("/admin/birthdays");
  const [editing, setEditing] = useState(null);
  const [dateOfBirth, setDateOfBirth] = useState("");
  const { loading: saving, run } = useAsyncAction();

  function editBirthday(employee) {
    setEditing(employee);
    setDateOfBirth(employee.dateOfBirth ? new Date(employee.dateOfBirth).toISOString().slice(0, 10) : "");
  }

  async function saveBirthday(event) {
    event.preventDefault();
    try {
      await run(() => api.patch(`/employees/${editing._id}`, { dateOfBirth }), "Date of birth updated");
      setEditing(null);
      reload();
    } catch {
      // useAsyncAction displays the save error.
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="page-accent-text mb-1 text-[10px] font-bold uppercase tracking-[0.16em]">Employee celebrations</p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">Birthday Management</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Set or update employee birthdays. Saved dates appear on the employee dashboard.</p>
      </div>
      <Card>
        <CardHeader title="Employee birthdays" description="Active employees, including profiles without a birthday yet" />
        <CardBody>
        <DataTable
          columns={[
            { key: "name", label: "Employee", render: (row) => `${row.firstName} ${row.lastName}` },
            { key: "department", label: "Department" },
            { key: "dateOfBirth", label: "Birthday", render: (row) => row.dateOfBirth ? formatDate(row.dateOfBirth) : <span className="text-slate-400">Not set</span> },
            { key: "actions", label: "Actions", render: (row) => <Button size="sm" variant="secondary" icon={Pencil} onClick={() => editBirthday(row)}>Edit date</Button> },
          ]}
          rows={items}
          loading={loading}
          error={error}
          emptyTitle="No active employees found"
        />
        </CardBody>
      </Card>

      <Modal open={Boolean(editing)} title={`Birthday — ${editing ? `${editing.firstName} ${editing.lastName}` : ""}`} onClose={() => setEditing(null)}>
        <form className="space-y-5" onSubmit={saveBirthday}>
          <Input
            label="Date of birth"
            type="date"
            value={dateOfBirth}
            onChange={(event) => setDateOfBirth(event.target.value)}
            required
            max={new Date().toISOString().slice(0, 10)}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
            <Button type="submit" icon={Cake} loading={saving}>Save birthday</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
