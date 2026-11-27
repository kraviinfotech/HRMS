import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import PDFDocument from "pdfkit";
import { Employee } from "../models/Employee.js";
import { Attendance } from "../models/Attendance.js";
import { Leave } from "../models/Leave.js";
import { Holiday } from "../models/Holiday.js";
import { Payroll } from "../models/Payroll.js";
import { env } from "../config/env.js";
import { assertOrThrow } from "../utils/httpError.js";
import { sumMoney, toMoney } from "../utils/money.js";
import { getPagination, paginate } from "../utils/pagination.js";
import { calculateOvertimeMinutes } from "../utils/attendanceCalculations.js";
import { getCompanySettings } from "./settingsService.js";

export function calculateIndianPayroll({
  salaryStructure,
  rules,
  unpaidLeaveDays = 0,
  workingDays = 30,
  scheduledMinutes = workingDays * 8 * 60,
  salaryProration = 1,
  overtimeMinutes = 0,
  overtimeMultiplier = 1.5,
  overtimeRatePerHour,
  lateMinutes = 0,
}) {
  const basic = toMoney(salaryStructure.basic);
  const hra = toMoney(salaryStructure.hra);
  const specialAllowance = toMoney(salaryStructure.specialAllowance);
  const reimbursements = toMoney(salaryStructure.reimbursements);
  const fullMonthlySalary = sumMoney([basic, hra, specialAllowance, reimbursements]);
  const proration = Math.min(Math.max(Number(salaryProration) || 0, 0), 1);
  const grossBeforeLoss = toMoney(fullMonthlySalary * proration);
  const dailyRate = toMoney(fullMonthlySalary / Math.max(workingDays, 1));
  const lossOfPay = toMoney(dailyRate * unpaidLeaveDays);
  const hourlyRate = scheduledMinutes > 0 ? fullMonthlySalary / (scheduledMinutes / 60) : 0;
  const hasEmployeeOvertimeRate = overtimeRatePerHour !== undefined && overtimeRatePerHour !== null;
  const effectiveOvertimeRate = hasEmployeeOvertimeRate ? Number(overtimeRatePerHour) : hourlyRate * Number(overtimeMultiplier || 1);
  const overtimePay = toMoney((Number(overtimeMinutes) / 60) * effectiveOvertimeRate);
  const lateDeduction = toMoney((Number(lateMinutes) / 60) * hourlyRate);
  const grossPay = toMoney(Math.max(grossBeforeLoss - lossOfPay - lateDeduction + overtimePay, 0));

  const earnings = [
    { label: "Basic", amount: toMoney(basic * proration) },
    { label: "HRA", amount: toMoney(hra * proration) },
    { label: "Special Allowance", amount: toMoney(specialAllowance * proration) },
    { label: "Reimbursements", amount: toMoney(reimbursements * proration) },
  ].filter((line) => line.amount > 0);

  if (lossOfPay > 0) {
    earnings.push({ label: "Loss of pay adjustment", amount: -lossOfPay });
  }
  if (overtimePay > 0) earnings.push({ label: `Overtime (${hasEmployeeOvertimeRate ? `INR ${toMoney(effectiveOvertimeRate)}/hour` : `${overtimeMultiplier}x`})`, amount: overtimePay });
  if (lateDeduction > 0) earnings.push({ label: "Late arrival adjustment", amount: -lateDeduction });

  const deductions = [];
  const pfRule = rules?.pf;
  if (pfRule?.enabled) {
    const pfAmount = toMoney(basic * proration * Number(pfRule.rate || 0));
    deductions.push({ label: "PF", amount: toMoney(pfRule.cap ? Math.min(pfAmount, pfRule.cap) : pfAmount) });
  }

  const esiRule = rules?.esi;
  if (esiRule?.enabled && (!esiRule.threshold || grossPay <= esiRule.threshold)) {
    deductions.push({ label: "ESI", amount: toMoney(grossPay * Number(esiRule.rate || 0)) });
  }

  const ptRule = rules?.professionalTax;
  if (ptRule?.enabled && grossPay >= Number(ptRule.threshold || 0)) {
    deductions.push({ label: "Professional Tax", amount: toMoney(ptRule.rate || 0) });
  }

  const tdsRule = rules?.tds;
  if (tdsRule?.enabled && grossPay >= Number(tdsRule.threshold || 0)) {
    deductions.push({ label: "TDS", amount: toMoney(grossPay * Number(tdsRule.rate || 0)) });
  }

  const totalDeductions = sumMoney(deductions.map((deduction) => deduction.amount));
  const netPay = toMoney(Math.max(grossPay - totalDeductions, 0));

  return { earnings, deductions, regularSalary: grossBeforeLoss, overtimePay, overtimeRatePerHour: effectiveOvertimeRate, lossOfPay, lateDeduction, grossPay, totalDeductions, netPay };
}

function dayKey(date) {
  const value = new Date(date);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function timeOnDate(date, time) {
  const [hours, minutes] = String(time || "09:00").split(":").map(Number);
  const result = new Date(date);
  result.setHours(hours, minutes, 0, 0);
  return result;
}

function scheduledShiftMinutes(startTime, endTime) {
  const day = new Date(2020, 0, 1);
  const start = timeOnDate(day, startTime);
  const end = timeOnDate(day, endTime);
  if (end <= start) end.setDate(end.getDate() + 1);
  return Math.max(Math.round((end - start) / 60000), 0);
}

function isApprovedLeaveOnDate(leave, date) {
  const key = dayKey(date);
  const start = dayKey(leave.startDate);
  const end = dayKey(leave.endDate);
  if (key < start || key > end) return 0;
  return leave.halfDay && start === end ? 0.5 : 1;
}

async function summarizeMonthlyAttendance(employee, month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const monthStart = new Date(year, monthNumber - 1, 1);
  const monthEnd = new Date(year, monthNumber, 0, 23, 59, 59, 999);
  const today = new Date();
  const isCurrentMonth = year === today.getFullYear() && monthNumber === today.getMonth() + 1;
  const endForRecords = isCurrentMonth ? new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999) : monthEnd;

  const [attendanceRows, approvedLeaves, holidays] = await Promise.all([
    Attendance.find({ employee: employee._id, date: { $gte: monthStart, $lte: endForRecords } }).lean(),
    Leave.find({ employee: employee._id, status: "approved", startDate: { $lte: monthEnd }, endDate: { $gte: monthStart } }).lean(),
    Holiday.find({ active: true, type: { $in: ["public", "company"] }, date: { $gte: monthStart, $lte: monthEnd } }).lean(),
  ]);

  const shift = employee.shift || null;
  const startTime = shift?.startTime || employee.shiftStartTime || "09:00";
  const endTime = shift?.endTime || employee.shiftEndTime || "18:00";
  const weeklyOffs = shift?.weeklyOffs?.length ? shift.weeklyOffs : [0];
  const holidayKeys = new Set(holidays.map((holiday) => dayKey(holiday.date)));
  const attendanceByDate = new Map(attendanceRows.map((row) => [dayKey(row.date), row]));
  const approvedDaysByDate = new Map();
  for (const leave of approvedLeaves) {
    const first = new Date(Math.max(new Date(leave.startDate).setHours(0, 0, 0, 0), monthStart.getTime()));
    const last = new Date(Math.min(new Date(leave.endDate).setHours(0, 0, 0, 0), monthEnd.getTime()));
    for (const day = new Date(first); day <= last; day.setDate(day.getDate() + 1)) {
      const value = isApprovedLeaveOnDate(leave, day);
      if (value) approvedDaysByDate.set(dayKey(day), Math.max(approvedDaysByDate.get(dayKey(day)) || 0, value));
    }
  }

  const joiningDate = new Date(employee.joiningDate);
  const exitDate = employee.exitDate ? new Date(employee.exitDate) : null;
  let scheduledWorkingDays = 0;
  let eligibleWorkingDays = 0;
  let absentDays = 0;
  let paidLeaveDays = 0;
  let lateMinutes = 0;
  let overtimeMinutes = 0;
  let scheduledMinutesPerMonth = 0;
  const shiftMinutes = scheduledShiftMinutes(startTime, endTime);

  for (let day = new Date(monthStart); day <= monthEnd; day.setDate(day.getDate() + 1)) {
    if (weeklyOffs.includes(day.getDay()) || holidayKeys.has(dayKey(day))) continue;
    scheduledWorkingDays += 1;
    scheduledMinutesPerMonth += shiftMinutes;

    if (day < new Date(joiningDate.getFullYear(), joiningDate.getMonth(), joiningDate.getDate())) continue;
    if (exitDate && day > new Date(exitDate.getFullYear(), exitDate.getMonth(), exitDate.getDate())) continue;
    eligibleWorkingDays += 1;

    if (isCurrentMonth && dayKey(day) > dayKey(today)) continue;
    const key = dayKey(day);
    const attendance = attendanceByDate.get(key);
    const paidLeave = approvedDaysByDate.get(key) || (attendance?.status === "on_leave" ? 1 : 0);
    if (paidLeave) {
      paidLeaveDays += paidLeave;
      continue;
    }
    if (!attendance && isCurrentMonth && key === dayKey(today)) continue;
    if (!attendance || attendance.status === "absent") {
      absentDays += 1;
      continue;
    }
    if (attendance.status === "half_day") absentDays += 0.5;

    const checkIn = attendance.checkInAt ? new Date(attendance.checkInAt) : null;
    const scheduledStart = timeOnDate(day, attendance.shiftStartTime || startTime);
    const rawLate = attendance.lateMinutes || (checkIn && checkIn > scheduledStart ? Math.round((checkIn - scheduledStart) / 60000) : 0);
    const grace = Number(attendance.shiftGraceMinutes ?? shift?.graceMinutes ?? 0);
    lateMinutes += Math.max(rawLate - grace, 0);

    const scheduledEnd = timeOnDate(day, attendance.shiftEndTime || endTime);
    if (scheduledEnd <= scheduledStart) scheduledEnd.setDate(scheduledEnd.getDate() + 1);
    overtimeMinutes += calculateOvertimeMinutes(attendance, scheduledEnd);
  }

  return { scheduledWorkingDays, eligibleWorkingDays, absentDays, paidLeaveDays, lateMinutes, overtimeMinutes, scheduledMinutesPerMonth };
}

export async function createPayrollDraft({ payload }) {
  const employee = await Employee.findById(payload.employee).populate("shift");
  assertOrThrow(employee, 404, "Employee not found");
  const existing = await Payroll.findOne({ employee: employee._id, month: payload.month });
  assertOrThrow(!existing || ["draft", "approved"].includes(existing.status), 409, "Finalized or paid payroll cannot be recalculated");
  const settings = await getCompanySettings();
  const attendanceSummary = await summarizeMonthlyAttendance(employee, payload.month);
  const salaryStructure = payload.salaryStructure || employee.salaryStructure?.toObject?.() || employee.salaryStructure || {};
  const regularSalary = sumMoney([salaryStructure.basic, salaryStructure.hra, salaryStructure.specialAllowance, salaryStructure.reimbursements]);
  assertOrThrow(regularSalary > 0, 400, "Set this employee's salary on the Salary Management page before creating payroll");
  const scheduledForRate = attendanceSummary.scheduledMinutesPerMonth || attendanceSummary.scheduledWorkingDays * 8 * 60;
  const calculation = calculateIndianPayroll({
    salaryStructure,
    rules: settings.payrollRules,
    unpaidLeaveDays: attendanceSummary.absentDays + Number(payload.unpaidLeaveDays || 0),
    workingDays: attendanceSummary.scheduledWorkingDays || 30,
    scheduledMinutes: scheduledForRate,
    salaryProration: attendanceSummary.scheduledWorkingDays
      ? attendanceSummary.eligibleWorkingDays / attendanceSummary.scheduledWorkingDays
      : 1,
    overtimeMinutes: attendanceSummary.overtimeMinutes,
    overtimeMultiplier: settings.attendancePolicy?.overtimeMultiplier || 1.5,
    overtimeRatePerHour: employee.overtimeRatePerHour ?? undefined,
    lateMinutes: attendanceSummary.lateMinutes,
  });

  return Payroll.findOneAndUpdate(
    { employee: employee._id, month: payload.month },
    {
      $set: {
        employee: employee._id,
        month: payload.month,
        status: "draft",
        salaryStructure,
        unpaidLeaveDays: attendanceSummary.absentDays + Number(payload.unpaidLeaveDays || 0),
        regularSalary: calculation.regularSalary,
        overtimeMinutes: attendanceSummary.overtimeMinutes,
        overtimePay: calculation.overtimePay,
        overtimeRatePerHour: calculation.overtimeRatePerHour,
        absentDays: attendanceSummary.absentDays,
        paidLeaveDays: attendanceSummary.paidLeaveDays,
        lateMinutes: attendanceSummary.lateMinutes,
        absenceDeduction: calculation.lossOfPay,
        lateDeduction: calculation.lateDeduction,
        scheduledWorkingDays: attendanceSummary.scheduledWorkingDays,
        eligibleWorkingDays: attendanceSummary.eligibleWorkingDays,
        earnings: calculation.earnings,
        deductions: calculation.deductions,
        grossPay: calculation.grossPay,
        totalDeductions: calculation.totalDeductions,
        netPay: calculation.netPay,
        effectiveDate: payload.effectiveDate || new Date(),
        assumptions: `Regular salary is prorated by scheduled workdays for the employee's joining/exit dates. Approved leave is paid. Missing workdays and additional admin-entered unpaid leave are deducted. Late deduction applies only after shift grace. OT is paid using the employee's saved per-hour OT rate where set; otherwise the company multiplier applies. Statutory deductions use configured company rules.`,
      },
    },
    { new: true, upsert: true, runValidators: true },
  ).populate("employee", "firstName lastName employeeCode department");
}

export async function listPayroll({ user, query }) {
  const { page, limit, skip } = getPagination(query);
  const filters = {};
  if (user.role === "employee") filters.employee = user.employee._id;
  if (user.role === "admin" && query.employee) filters.employee = query.employee;
  if (query.month) filters.month = query.month;
  if (query.status) filters.status = query.status;

  return paginate(
    Payroll.find(filters).populate("employee", "firstName lastName employeeCode department").sort({ month: -1 }).skip(skip).limit(limit),
    Payroll.countDocuments(filters),
    { page, limit },
  );
}

export async function finalizePayroll({ admin, id }) {
  const payroll = await Payroll.findById(id).populate("employee", "firstName lastName employeeCode");
  assertOrThrow(payroll, 404, "Payroll record not found");
  assertOrThrow(["draft", "approved"].includes(payroll.status), 409, "Only draft or approved payroll can be finalized");

  payroll.status = "finalized";
  payroll.finalizedBy = admin._id;
  payroll.finalizedAt = new Date();
  await payroll.save();
  return payroll;
}

export async function getAuthorizedPayroll({ user, id }) {
  const payroll = await Payroll.findById(id).populate("employee", "firstName lastName employeeCode department designation");
  assertOrThrow(payroll, 404, "Payroll record not found");
  if (user.role !== "admin") {
    assertOrThrow(payroll.employee._id.toString() === user.employee._id.toString(), 403, "You can only access your own payroll records");
    assertOrThrow(["finalized", "paid"].includes(payroll.status), 403, "Payroll is not released yet");
  }
  return payroll;
}

export async function generatePayslip({ user, id }) {
  const payroll = await getAuthorizedPayroll({ user, id });
  await fsp.mkdir(env.PAYSLIP_DIR, { recursive: true });
  const filename = `payslip-${payroll.employee.employeeCode}-${payroll.month}.pdf`;
  const filePath = path.join(env.PAYSLIP_DIR, filename);

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48 });
    const stream = fs.createWriteStream(filePath);
    stream.on("finish", resolve);
    stream.on("error", reject);
    doc.pipe(stream);
    doc.fontSize(18).text("Kravi Infotech Payslip", { align: "center" });
    doc.moveDown();
    doc.fontSize(11).text(`Employee: ${payroll.employee.firstName} ${payroll.employee.lastName}`);
    doc.text(`Employee ID: ${payroll.employee.employeeCode}`);
    doc.text(`Month: ${payroll.month}`);
    doc.text(`Status: ${payroll.status}`);
    doc.moveDown();
    doc.fontSize(13).text("Earnings");
    payroll.earnings.forEach((line) => doc.fontSize(11).text(`${line.label}: INR ${line.amount.toFixed(2)}`));
    doc.moveDown();
    doc.fontSize(11).text(`Regular salary: INR ${Number(payroll.regularSalary || 0).toFixed(2)}`);
    doc.text(`Overtime: ${Number(payroll.overtimeMinutes || 0)} minutes; INR ${Number(payroll.overtimePay || 0).toFixed(2)}`);
    doc.text(`Employee OT rate: INR ${Number(payroll.overtimeRatePerHour || 0).toFixed(2)} per hour`);
    doc.text(`Approved paid leave: ${Number(payroll.paidLeaveDays || 0)} days`);
    doc.text(`Unpaid absence: ${Number(payroll.absentDays || 0)} days; deduction INR ${Number(payroll.absenceDeduction || 0).toFixed(2)}`);
    doc.text(`Late after grace: ${Number(payroll.lateMinutes || 0)} minutes; deduction INR ${Number(payroll.lateDeduction || 0).toFixed(2)}`);
    doc.moveDown();
    doc.fontSize(13).text("Deductions");
    payroll.deductions.forEach((line) => doc.fontSize(11).text(`${line.label}: INR ${line.amount.toFixed(2)}`));
    doc.moveDown();
    doc.fontSize(12).text(`Gross Pay: INR ${payroll.grossPay.toFixed(2)}`);
    doc.text(`Total Deductions: INR ${payroll.totalDeductions.toFixed(2)}`);
    doc.fontSize(14).text(`Net Pay: INR ${payroll.netPay.toFixed(2)}`);
    doc.moveDown();
    doc.fontSize(9).text(payroll.assumptions);
    doc.end();
  });

  payroll.payslipPath = filePath;
  await payroll.save();
  return { payroll, filePath, filename };
}
