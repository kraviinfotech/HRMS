import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { api } from "../../api/client.js";
import { ResourceForm } from "../../components/resource/ResourceForm.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Card, CardBody } from "../../components/ui/Card.jsx";
import { DataTable } from "../../components/ui/DataTable.jsx";
import { Modal } from "../../components/ui/Modal.jsx";
import { useAsyncAction } from "../../hooks/useAsyncAction.js";
import { useResource } from "../../hooks/useResource.js";
import { formatMoney } from "../../utils/format.js";

function monthlySalary(employee) {
  const structure = employee.salaryStructure || {};
  return Number(structure.basic || 0) + Number(structure.hra || 0) + Number(structure.specialAllowance || 0) + Number(structure.reimbursements || 0);
}

export default function Salary() {
  const [page, setPage] = useState(1);
  const { items: employees, meta, loading, error, reload } = useResource("/employees", { page, limit: 100 });
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const { loading: saving, run } = useAsyncAction();

  const fields = useMemo(() => [
    { name: "salaryStructure.basic", label: "Basic monthly salary (INR)", type: "number", min: 0.01, step: "0.01", required: true, defaultValue: selectedEmployee?.salaryStructure?.basic ?? "" },
    { name: "salaryStructure.hra", label: "HRA per month (INR)", type: "number", min: 0, step: "0.01", defaultValue: selectedEmployee?.salaryStructure?.hra ?? 0 },
    { name: "salaryStructure.specialAllowance", label: "Special allowance per month (INR)", type: "number", min: 0, step: "0.01", defaultValue: selectedEmployee?.salaryStructure?.specialAllowance ?? 0 },
    { name: "salaryStructure.reimbursements", label: "Monthly reimbursements (INR)", type: "number", min: 0, step: "0.01", defaultValue: selectedEmployee?.salaryStructure?.reimbursements ?? 0 },
    { name: "overtimeRatePerHour", label: "OT rate per hour (INR)", type: "number", min: 0, step: "0.01", required: true, defaultValue: selectedEmployee?.overtimeRatePerHour ?? 0 },
  ], [selectedEmployee]);

  async function saveSalary(payload) {
    await run(() => api.patch(`/employees/${selectedEmployee._id}`, payload), "Salary settings saved");
    setSelectedEmployee(null);
    reload();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-normal text-slate-950 dark:text-white">Salary Management</h1>
        <p className="mt-1 text-sm text-slate-500">Set each employee’s monthly salary and overtime rate. Payroll drafts use these saved values.</p>
      </div>
      <Card>
        <CardBody className="p-0">
          <DataTable
            columns={[
              { key: "employeeCode", label: "Employee ID" },
              { key: "name", label: "Employee", render: (row) => `${row.firstName} ${row.lastName}` },
              { key: "department", label: "Department" },
              { key: "basic", label: "Basic / month", render: (row) => formatMoney(row.salaryStructure?.basic) },
              { key: "hra", label: "HRA", render: (row) => formatMoney(row.salaryStructure?.hra) },
              { key: "specialAllowance", label: "Special allowance", render: (row) => formatMoney(row.salaryStructure?.specialAllowance) },
              { key: "reimbursements", label: "Reimbursements", render: (row) => formatMoney(row.salaryStructure?.reimbursements) },
              { key: "monthlySalary", label: "Monthly total", render: (row) => formatMoney(monthlySalary(row)) },
              { key: "overtimeRatePerHour", label: "OT / hour", render: (row) => formatMoney(row.overtimeRatePerHour) },
              { key: "actions", label: "Actions", render: (row) => <Button icon={Pencil} variant="secondary" onClick={() => setSelectedEmployee(row)}>Edit salary</Button> },
            ]}
            rows={employees}
            loading={loading}
            error={error}
            meta={meta}
            onPage={setPage}
            emptyTitle="No employees found"
          />
        </CardBody>
      </Card>
      <Modal open={Boolean(selectedEmployee)} title={`Salary: ${selectedEmployee?.firstName || ""} ${selectedEmployee?.lastName || ""}`} onClose={() => setSelectedEmployee(null)}>
        {selectedEmployee ? <ResourceForm key={selectedEmployee._id} fields={fields} onSubmit={saveSalary} loading={saving} submitLabel="Save salary" /> : null}
      </Modal>
    </div>
  );
}
