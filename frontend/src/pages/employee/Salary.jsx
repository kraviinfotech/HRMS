import { Download } from "lucide-react";
import { Badge } from "../../components/ui/Badge.jsx";
import { ResourcePage } from "../../components/resource/ResourcePage.jsx";
import { formatMoney } from "../../utils/format.js";
import { downloadFromApi } from "../../utils/download.js";
import { minutesToHours } from "../../utils/format.js";

export default function EmployeeSalary() {
  return (
    <ResourcePage
      title="My Salary"
      endpoint="/payroll"
      columns={[
        { key: "month", label: "Month" },
        { key: "regularSalary", label: "Regular Salary", render: (row) => formatMoney(row.regularSalary ?? row.grossPay) },
        { key: "overtimeMinutes", label: "OT Hours", render: (row) => minutesToHours(row.overtimeMinutes) },
        { key: "overtimePay", label: "OT Pay", render: (row) => formatMoney(row.overtimePay) },
        { key: "absentDays", label: "Absent Days", render: (row) => row.absentDays || 0 },
        { key: "unpaidLeaveDays", label: "LOP Days / Deduction", render: (row) => `${row.unpaidLeaveDays || 0} / ${formatMoney(row.absenceDeduction)}` },
        { key: "paidLeaveDays", label: "Paid Leave", render: (row) => row.paidLeaveDays || 0 },
        { key: "lateMinutes", label: "Late (deductible)", render: (row) => `${minutesToHours(row.lateMinutes)} / ${formatMoney(row.lateDeduction)}` },
        { key: "grossPay", label: "Gross After Attendance", render: (row) => formatMoney(row.grossPay) },
        { key: "totalDeductions", label: "Deductions", render: (row) => formatMoney(row.totalDeductions) },
        { key: "netPay", label: "Final Salary", render: (row) => formatMoney(row.netPay) },
        { key: "status", label: "Status", render: (row) => <Badge value={row.status} /> },
      ]}
      rowActions={[
        {
          label: "Payslip",
          icon: Download,
          run: (row) => downloadFromApi(`/payroll/${row._id}/payslip`, `payslip-${row.month}.pdf`),
          success: "Payslip downloaded",
          disabled: (row) => !["finalized", "paid"].includes(row.status),
        },
      ]}
    />
  );
}
