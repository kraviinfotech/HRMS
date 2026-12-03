import { Attendance } from "../models/Attendance.js";
import { Employee } from "../models/Employee.js";
import { getCompanySettings } from "./settingsService.js";
import { assertOrThrow } from "../utils/httpError.js";
import { endOfLocalDay, minutesBetween, startOfLocalDay } from "../utils/dates.js";
import { getPagination, paginate } from "../utils/pagination.js";
import { ensureEmployeeForUser } from "./employeeService.js";
import { calculateOvertimeMinutes } from "../utils/attendanceCalculations.js";

const DEFAULT_SHIFT_START = "09:00";
const DEFAULT_SHIFT_END = "18:00";
const MAX_ATTENDANCE_RESET_HOURS = 72;
const MAX_ATTENDANCE_LOOKBACK_MS = MAX_ATTENDANCE_RESET_HOURS * 60 * 60 * 1000;

function resetWindowHours(employee, companyHours) {
  const employeeHours = Number(employee?.attendanceResetHours);
  return employeeHours >= 1 && employeeHours <= 72 ? employeeHours : companyHours;
}

function resetPolicy(employee, companyHours) {
  const mode = employee?.attendanceResetMode === "at_time" && /^([01]\d|2[0-3]):[0-5]\d$/.test(employee?.attendanceResetTime || "")
    ? "at_time"
    : "after_hours";
  return {
    mode,
    hours: resetWindowHours(employee, companyHours),
    time: mode === "at_time" ? employee.attendanceResetTime : null,
  };
}

function resetDeadline(checkInAt, policy) {
  const startedAt = new Date(checkInAt);
  if (policy.mode === "at_time" && policy.time) {
    const [hours, minutes] = policy.time.split(":").map(Number);
    const deadline = new Date(startedAt);
    deadline.setHours(hours, minutes, 0, 0);
    if (deadline <= startedAt) deadline.setDate(deadline.getDate() + 1);
    return deadline;
  }
  return new Date(startedAt.getTime() + policy.hours * 60 * 60 * 1000);
}

function timeOnDate(date, time) {
  const [hours, minutes] = String(time).split(":").map(Number);
  const value = new Date(date);
  value.setHours(hours, minutes, 0, 0);
  return value;
}

function shiftWindowFor(attendance) {
  const start = timeOnDate(attendance.date, attendance.shiftStartTime || DEFAULT_SHIFT_START);
  const end = timeOnDate(attendance.date, attendance.shiftEndTime || DEFAULT_SHIFT_END);
  if (end <= start) {
    end.setDate(end.getDate() + 1);
  }
  return { start, end };
}

function latestPunch(attendance) {
  const punches = attendance?.punches || [];
  return punches[punches.length - 1] || null;
}

function openSessionStartedAt(attendance, policy, now = new Date()) {
  const punch = latestPunch(attendance);
  if (punch?.type !== "check_in" || !punch.at) return null;

  const startedAt = new Date(punch.at);
  return now < resetDeadline(startedAt, policy) ? startedAt : null;
}

function hasStaleOpenSession(attendance, policy, now = new Date()) {
  const punch = latestPunch(attendance);
  if (punch?.type !== "check_in" || !punch.at) return false;
  return now >= resetDeadline(punch.at, policy);
}

function activeAttendanceStatus(attendance) {
  const shiftStart = timeOnDate(attendance.date, attendance.shiftStartTime || DEFAULT_SHIFT_START);
  attendance.lateMinutes = Math.max(minutesBetween(shiftStart, attendance.checkInAt), 0);
  const graceMinutes = Number(attendance.shiftGraceMinutes ?? attendance.shift?.graceMinutes ?? 0);
  return attendance.lateMinutes > graceMinutes ? "late" : "present";
}

function completedDurationMinutes(punches = []) {
  let openPunchAt = null;
  let totalMinutes = 0;

  for (const punch of punches) {
    if (punch.type === "check_in") {
      openPunchAt = punch.at;
    } else if (punch.type === "check_out" && openPunchAt) {
      totalMinutes += minutesBetween(openPunchAt, punch.at);
      openPunchAt = null;
    }
  }

  return totalMinutes;
}

function applyCheckoutSummary(attendance) {
  const { start, end } = shiftWindowFor(attendance);
  attendance.durationMinutes = completedDurationMinutes(attendance.punches);
  attendance.lateMinutes = Math.max(minutesBetween(start, attendance.checkInAt), 0);
  attendance.overtimeMinutes = calculateOvertimeMinutes(attendance, end);
  const graceMinutes = Number(attendance.shiftGraceMinutes ?? attendance.shift?.graceMinutes ?? 0);
  attendance.status = attendance.lateMinutes > graceMinutes ? "late" : "present";
}

async function expireStaleOpenAttendances(employeeId) {
  const now = new Date();
  const settings = await getCompanySettings();
  const companyHours = Number(settings.attendancePolicy?.resetOpenCheckInHours) || 24;
  const filter = {
    "punches.type": "check_in",
  };

  if (employeeId) {
    filter.employee = employeeId;
  }

  const candidates = await Attendance.find(filter).populate("employee", "attendanceResetMode attendanceResetHours attendanceResetTime");
  await Promise.all(
    candidates.map(async (attendance) => {
      const punch = latestPunch(attendance);
      if (punch?.type !== "check_in" || !punch.at) return;

      const policy = resetPolicy(attendance.employee, companyHours);
      if (hasStaleOpenSession(attendance, policy, now)) {
        if (["absent", "missing_checkout"].includes(attendance.status)) return;

        const staleNote = `Marked absent because checkout was not completed before the check-in reset deadline for ${new Date(punch.at).toISOString()}.`;
        attendance.auditTrail ||= [];
        if (attendance.auditTrail.some((entry) => entry.action === "auto_absent" && entry.note === staleNote)) return;

        const completedMinutes = completedDurationMinutes(attendance.punches);
        attendance.status = completedMinutes > 0 ? "missing_checkout" : "absent";
        attendance.durationMinutes = completedMinutes;
        attendance.overtimeMinutes = calculateOvertimeMinutes(attendance, shiftWindowFor(attendance).end);
        attendance.auditTrail.push({
          action: "auto_absent",
          at: now,
          note: staleNote,
        });
        await attendance.save();
        return;
      }

      if (["absent", "missing_checkout"].includes(attendance.status)) {
        attendance.status = activeAttendanceStatus(attendance);
        await attendance.save();
      }
    }),
  );
}

export async function resetExpiredAttendances() {
  await expireStaleOpenAttendances();
}

async function findOpenAttendance(employeeId, policy, now = new Date()) {
  const cutoff = new Date(now.getTime() - MAX_ATTENDANCE_LOOKBACK_MS);
  const candidates = await Attendance.find({
    employee: employeeId,
    date: { $gte: startOfLocalDay(cutoff) },
    "punches.type": "check_in",
  }).sort({ checkInAt: -1 });

  return candidates.find((attendance) => {
    const punch = latestPunch(attendance);
    if (punch?.type !== "check_in" || !punch.at) return false;
    return openSessionStartedAt(attendance, policy, now) !== null;
  }) || null;
}

function canResumeAttendance(attendance, policy, now = new Date()) {
  const punch = latestPunch(attendance);
  return punch?.type === "check_out"
    && attendance.checkInAt
    && now < resetDeadline(attendance.checkInAt, policy);
}

async function findResumableAttendance(employeeId, policy, now = new Date()) {
  const cutoff = new Date(now.getTime() - MAX_ATTENDANCE_LOOKBACK_MS);
  const candidates = await Attendance.find({
    employee: employeeId,
    date: { $gte: startOfLocalDay(cutoff) },
    status: { $ne: "absent" },
    "punches.type": "check_out",
  }).sort({ checkOutAt: -1, checkInAt: -1 });

  return candidates.find((attendance) => canResumeAttendance(attendance, policy, now)) || null;
}

async function getAttendanceResetPolicy(employeeId) {
  const [settings, employeeSettings] = await Promise.all([
    getCompanySettings(),
    Employee.findById(employeeId).select("attendanceResetMode attendanceResetHours attendanceResetTime").lean(),
  ]);
  return resetPolicy(employeeSettings, Number(settings.attendancePolicy?.resetOpenCheckInHours) || 24);
}

function attendanceFilters({ query, user }) {
  const filters = {};

  if (user.role !== "admin") {
    filters.employee = user.employee._id;
  } else if (query.employee) {
    filters.employee = query.employee;
  }

  if (query.status) filters.status = query.status;
  if (query.from || query.to) {
    filters.date = {};
    if (query.from) filters.date.$gte = startOfLocalDay(query.from);
    if (query.to) filters.date.$lte = endOfLocalDay(query.to);
  }

  return filters;
}

export async function getTodayAttendance(user) {
  const employee = await ensureEmployeeForUser(user);
  await expireStaleOpenAttendances(employee._id);
  const policy = await getAttendanceResetPolicy(employee._id);
  const openAttendance = await findOpenAttendance(employee._id, policy);
  const attendance = openAttendance || await Attendance.findOne({
    employee: employee._id,
    date: startOfLocalDay(),
  });

  if (openAttendance) {
    return {
      attendance,
      resetMode: policy.mode,
      resetAfterHours: policy.hours,
      resetAtTime: policy.time,
      resetAt: resetDeadline(latestPunch(openAttendance).at, policy).toISOString(),
    };
  }
  return {
    attendance,
    resetMode: policy.mode,
    resetAfterHours: policy.hours,
    resetAtTime: policy.time,
    resetAt: null,
  };
}

export async function checkIn(user, location) {
  const employee = await ensureEmployeeForUser(user);
  await expireStaleOpenAttendances(employee._id);
  const now = new Date();
  const policy = await getAttendanceResetPolicy(employee._id);
  const openAttendance = await findOpenAttendance(employee._id, policy, now);
  assertOrThrow(!openAttendance, 409, "You already have an active check-in. Please check out first.");

  const date = startOfLocalDay(now);
  const resumableAttendance = await findResumableAttendance(employee._id, policy, now);
  const existing = resumableAttendance || (await Attendance.findOne({ employee: employee._id, date }));

  const attendance =
    existing ||
    new Attendance({
      employee: employee._id,
      user: user._id,
      date,
      status: "present",
      shift: employee.shift?._id || employee.shift || undefined,
      shiftName: employee.shift?.name,
      shiftGraceMinutes: employee.shift?.graceMinutes || 0,
      shiftStartTime: employee.shift?.startTime || employee.shiftStartTime || DEFAULT_SHIFT_START,
      shiftEndTime: employee.shift?.endTime || employee.shiftEndTime || DEFAULT_SHIFT_END,
      auditTrail: [],
    });

  attendance.checkInAt ||= now;
  attendance.checkOutAt = null;
  attendance.status = "present";
  attendance.punches.push({ type: "check_in", at: now, location });
  attendance.overtimeMinutes = calculateOvertimeMinutes(attendance, shiftWindowFor(attendance).end);
  attendance.status = activeAttendanceStatus(attendance);
  attendance.auditTrail.push({ action: "check_in", actor: user._id, note: "Employee check-in" });
  await attendance.save();
  return attendance;
}

export async function checkOut(user, location) {
  const employee = await ensureEmployeeForUser(user);
  await expireStaleOpenAttendances(employee._id);
  const now = new Date();
  const policy = await getAttendanceResetPolicy(employee._id);
  const attendance = await findOpenAttendance(employee._id, policy, now);
  assertOrThrow(attendance && openSessionStartedAt(attendance, policy, now), 409, "Check-in is required before check-out");

  attendance.punches ||= [];
  attendance.auditTrail ||= [];
  attendance.punches.push({ type: "check_out", at: now, location });
  attendance.checkOutAt = now;
  applyCheckoutSummary(attendance);
  attendance.auditTrail.push({ action: "check_out", actor: user._id, note: "Employee check-out" });
  await attendance.save();
  return attendance;
}

export async function listAttendance({ query, user }) {
  await expireStaleOpenAttendances(user.role !== "admin" ? user.employee._id : undefined);
  const { page, limit, skip } = getPagination(query);
  const filters = attendanceFilters({ query, user });

  return paginate(
    Attendance.find(filters)
      .populate("employee", "firstName lastName employeeCode department email")
      .populate("shift", "name startTime endTime graceMinutes")
      .sort({ date: -1, checkInAt: -1 })
      .skip(skip)
      .limit(limit),
    Attendance.countDocuments(filters),
    { page, limit },
  );
}

export async function listAttendanceForReport({ query, user }) {
  await expireStaleOpenAttendances(user.role !== "admin" ? user.employee._id : undefined);
  return Attendance.find(attendanceFilters({ query, user }))
    .populate("employee", "firstName lastName employeeCode department email")
    .populate("shift", "name startTime endTime graceMinutes")
    .sort({ date: -1, checkInAt: -1 })
    .lean();
}

export async function requestAttendanceCorrection({ user, id, reason }) {
  const attendance = await Attendance.findById(id);
  assertOrThrow(attendance, 404, "Attendance record not found");
  assertOrThrow(attendance.employee.toString() === user.employee._id.toString(), 403, "You can only correct your own attendance");

  attendance.correctionRequest = {
    status: "pending",
    requestedBy: user._id,
    requestedAt: new Date(),
    reason,
  };
  attendance.auditTrail.push({ action: "correction_requested", actor: user._id, note: reason });
  await attendance.save();
  return attendance;
}

export async function reviewAttendanceCorrection({ admin, id, status, note }) {
  const attendance = await Attendance.findById(id);
  assertOrThrow(attendance, 404, "Attendance record not found");
  assertOrThrow(attendance.correctionRequest?.status === "pending", 409, "No pending correction request exists");

  attendance.correctionRequest.status = status;
  attendance.correctionRequest.adminNote = note;
  attendance.auditTrail.push({ action: `correction_${status}`, actor: admin._id, note });
  await attendance.save();
  return attendance;
}

export const attendanceRules = { resetPolicy, resetDeadline, hasStaleOpenSession, canResumeAttendance, activeAttendanceStatus };
