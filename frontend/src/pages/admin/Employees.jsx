import { Download, PauseCircle, PlayCircle, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { ResourcePage } from "../../components/resource/ResourcePage.jsx";
import { formatDate, formatMoney } from "../../utils/format.js";
import { downloadFromApi } from "../../utils/download.js";

const baseFields = [
  { name: "firstName", label: "First name", required: true },
  { name: "lastName", label: "Last name", required: true },
  { name: "email", label: "Email", type: "email", required: true },
  {
    name: "password",
    label: "Initial password",
    type: "password",
    required: true,
    autoComplete: "new-password",
    minLength: 10,
    placeholder: "Minimum 10 characters",
    validation: {
      minLength: { value: 10, message: "Password must be at least 10 characters" },
      pattern: {
        value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
        message: "Password must include uppercase, lowercase, and a number",
      },
    },
  },
  { name: "phone", label: "Phone" },
  { name: "department", label: "Department", required: true },
  { name: "designation", label: "Designation", required: true },
  { name: "joiningDate", label: "Joining date", type: "date", required: true },
  { name: "dateOfBirth", label: "Date of birth", type: "date" },
  { name: "address", label: "Address", type: "textarea" },
  { name: "salaryStructure.basic", label: "Basic monthly salary (INR)", type: "number", min: 0.01, step: "0.01", required: true },
  { name: "salaryStructure.hra", label: "HRA per month (INR)", type: "number", min: 0, step: "0.01", defaultValue: 0 },
  { name: "salaryStructure.specialAllowance", label: "Special allowance per month (INR)", type: "number", min: 0, step: "0.01", defaultValue: 0 },
  { name: "salaryStructure.reimbursements", label: "Monthly reimbursements (INR)", type: "number", min: 0, step: "0.01", defaultValue: 0 },
  { name: "overtimeRatePerHour", label: "OT rate per hour (INR)", type: "number", min: 0, step: "0.01", required: true, defaultValue: 0 },
];

export default function Employees() {
  return (
    <ResourcePage
      title="Employee Management"
      endpoint="/employees"
      createLabel="Add employee"
      fields={baseFields}
      columns={[
        { key: "employeeCode", label: "Employee ID" },
        {
          key: "name",
          label: "Name",
          render: (row) => <Link className="page-accent-link font-medium" to={`/admin/employees/${row._id}`}>{`${row.firstName} ${row.lastName}`}</Link>,
        },
        { key: "email", label: "Email" },
        { key: "department", label: "Department" },
        { key: "designation", label: "Designation" },
        { key: "monthlySalary", label: "Monthly salary", render: (row) => formatMoney(Number(row.salaryStructure?.basic || 0) + Number(row.salaryStructure?.hra || 0) + Number(row.salaryStructure?.specialAllowance || 0) + Number(row.salaryStructure?.reimbursements || 0)) },
        { key: "overtimeRatePerHour", label: "OT / hour", render: (row) => formatMoney(row.overtimeRatePerHour) },
        { key: "joiningDate", label: "Joined", render: (row) => formatDate(row.joiningDate) },
        { key: "employmentStatus", label: "Status", render: (row) => <Badge value={row.employmentStatus} /> },
      ]}
      filters={[
        {
          name: "employmentStatus",
          label: "Status",
          options: ["active", "probation", "notice", "exited", "inactive"].map((value) => ({ value, label: value })),
        },
      ]}
      rowActions={[
        {
          label: "Deactivate",
          icon: PauseCircle,
          path: (row) => `/employees/${row._id}/status`,
          body: { status: "inactive" },
          disabled: (row) => row.employmentStatus === "inactive",
          confirmMessage: "Deactivate this employee account?",
        },
        {
          label: "Reactivate",
          icon: PlayCircle,
          path: (row) => `/employees/${row._id}/status`,
          body: { status: "active" },
          disabled: (row) => row.employmentStatus === "active",
          confirmMessage: "Reactivate this employee account?",
        },
        {
          label: "Delete",
          icon: Trash2,
          variant: "danger",
          method: "delete",
          path: (row) => `/employees/${row._id}`,
          confirmTitle: "Delete employee?",
          confirmMessage: "This will permanently delete this employee, login account, attendance, leave, payroll, timesheet, task, ticket, document, session, notification, and OTP records. This cannot be undone.",
          success: "Employee deleted",
        },
      ]}
      emptyTitle="No employees found"
    />
  );
}

export function EmployeeExportButton() {
  return (
    <Button icon={Download} variant="secondary" onClick={() => downloadFromApi("/employees/export", "employees.csv")}>
      Export
    </Button>
  );
}
